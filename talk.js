// 和岛民用英语自由聊天（AI 语音对话）：window.EchoTalk
// 浏览器 ⇄ 中转服务 server/relay.js（WebSocket）⇄ 阿里云百炼 Qwen-Omni 实时语音。密钥只在中转服务里（APK 里在原生桥里）。
// 按住按钮说话（16kHz 16 位 PCM 分块发出），松开发送；岛民用自己的音色回答（24kHz PCM 边收边播），屏幕上显示双方的话。
// 聊完让文字模型打分：按小步骤给星（差 1 步也算完成）、一句表扬、最多两条改进。连不上服务时提示家长设置，不影响别的玩法。
// 家长 2026-10-07 定的规矩：
// - 学习锁的「聊天」看这台手机上数的：今天用语音说满 6 句英语（识别结果 ≥3 个英文词、不含中文），或完成一个小目标。打字的不算句数、不给金币、不开锁
// - 麦克风能用时打字框收起来；返回键 / 切后台 = 结束并评价；评价超时也先存记录、照样计句数
// - 聊天里有「帮帮我」「再听一遍」「点一下看中文」；目标拆成小步骤实时打勾；每个角色几个目标轮换；岛民记得上次聊过的游戏里的小事（只存手机里）
// - 孩子说难过、被欺负、有危险时岛民认真回应并让他告诉家长 / 老师，这段聊天打上标记，家长输密码能看全文
// 给 game.js 的接口：EchoTalk.today()（学习锁用）、EchoTalk.endIfOpen()（返回键用）、EchoTalk.concerns()（周报「有几段聊天需要家长看看」）
(function () {
  'use strict';
  let NPCS = window.TALK_NPCS;     // 别的语言的课：game.js 换成 course.json 的 TALK（useNpcs）
  const Core = () => window.TalkCore;
  let G = null;                    // game.js 给的工具（S、save、toast、esc、openModal……）
  // 在学别的语言（tools/course/ENGINE.md §4、tools/course/TALK.md §4）：这门语言能不能和岛民聊，看服务器会不会——
  // 云端模式看 GET /v1/me 的 talkLangs（account.js 的 talkLang），网页版的中转服务看它 /health 回的 talkLangs（relayLangs，见下面）；
  // 老服务器、APK 直连阿里云 = 不会：照旧写「这门语言的 AI 聊天还在做」，学习锁里聊天那一项整天免。
  // 第二轮（2026-11-21 傍晚，TALK.md「第二轮」C）：支线委托、口语题的 AI 发音点评也看服务器——它另说两样：questLangs（会用哪些语言做委托）、
  // tipLangs（会用哪些语言写点评），和 talkLangs 在同一个地方问（云端模式 account.js 的 questLang / tipLang，中转服务的 /health）。
  // 老服务器没有这两个字段 = 不会：委托人头上没有「?」、没有点评，和第一轮一样。
  // CL() 在学哪门语言（'' = 英语课：下面每一处英语课走的都是原来那一行）；coreLang：打包进来的 talk-core.js 认不认这门语言
  // （数句子、判完成的规则在它那里；它不认就当这门语言聊不了）
  const CL = () => (G && G.lang && typeof G.course === 'string' && G.course !== 'en' ? G.course : '');
  const coreLang = l => { const c = Core(); try { return !!(l && c && typeof c.langOk === 'function' && c.langOk(l) === l); } catch (e) { return false; } };
  // k：'' 聊天（talkLangs）/ 'q' 委托（questLangs）/ 't' 发音点评（tipLangs）
  const SRV_FN = { '': 'talkLang', q: 'questLang', t: 'tipLang' };
  const langSrv = (l, k) => {
    k = k || '';
    if (cloudOn()) { try { const A = ACC(), f = A && A[SRV_FN[k]]; return typeof f === 'function' && !!f(l); } catch (e) { return false; } }
    if (direct()) return false;
    return relayLangs(k).includes(l);
  };
  const langTalk = () => { const l = CL(); return !!l && coreLang(l) && langSrv(l); };
  const langOff = () => !!(G && G.lang) && !langTalk();
  // 别的课里委托开不开：能聊（上面那一条）+ 服务器会用这门语言做委托 + 课程包里有委托的内容（game.js 的 questLoc 查 course.json 的 QUESTS）。
  // 英语课一直 true。给了 id：这一条在课程包里有没有、小步骤和 quests.js 是不是一样多（不一样多的界面和服务器对不上，不出）
  function questLoc(id) {
    const q = window.QUESTS && Object.prototype.hasOwnProperty.call(QUESTS.byId, id) ? QUESTS.byId[id] : null;
    let loc = null; try { loc = q && G && G.questLoc ? G.questLoc(id) : null; } catch (e) { loc = null; }
    return loc && Array.isArray(loc.steps) && loc.steps.length === q.steps.length ? loc : null;
  }
  function questOk(id) {
    const l = CL();
    if (!l) return !(G && G.lang);   // 英语课：照旧（在学别的语言、可是语言代码不认得：不出）
    if (!langTalk() || !langSrv(l, 'q')) return false;
    return id == null ? !!(G && G.questLoc) : !!questLoc(id);
  }
  // 别的课里口语题的 AI 发音点评出不出（game.js 的 aiTip 问）：服务器会用这门语言写点评才出
  const tipOk = () => { if (shutWhy('tip')) return false; const l = CL(); return l ? langSrv(l, 't') : !(G && G.lang); };
  const $ = s => document.querySelector(s);
  const LS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k) || ''; if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { return ''; } };
  // 等老师评价最多几毫秒、HTTPS 请求超时（测试里改短：EchoTalk.cfg）
  const CFG = { evalWait: 20000, httpWait: 15000, sayOk: 1100 };
  const NEED = (window.TalkCore && TalkCore.VOICE_NEED) || 6;

  // ---------- 界面文字（i18n.js 字表；键前缀 tk.） ----------
  // 2026-11-19 搬进来。中文和原来一字不差；英文写得短、写得浅。岛民的话、委托和角色的中文意思是内容，按 gloss 显示（英语界面不显示）。
  // 给 AI 的提示词不是界面，在 talk-core.js（评语、点评按界面语言要）
  const I18N = window.EchoI18n;
  const tx = (k, p) => (I18N ? I18N.t(k, p) : k), hx = (k, p) => (I18N ? I18N.h(k, p) : k);
  // 数据里有 zh / en 两个名字的（委托名、目标、岛名）：按界面语言取
  const lbl = o => (I18N ? I18N.label(o) : (o && o.zh) || '');
  // 内容的中文意思（岛民的中文名、话题、词卡）：中文界面给中文，英语界面给 null（不显示）
  const gloss = o => (I18N ? I18N.gloss(o) : (o && o.zh) || null);
  // 中文界面：才有「点岛民的话看中文」（只会翻成中文），小步骤才显示数据里的中文
  const zhUi = () => !I18N || I18N.lang() === 'zh';
  const loc = () => (I18N ? I18N.locale() : 'zh-CN');
  // 小步骤给学习者看的那句：中文界面用数据里的中文；别的界面语言用英文的步骤说明（goalOf 的 task，现在只有地图上随便聊的人有），
  // 没有就写「第 n 步」（点一下看示范句）
  const stepTxt = (s, k) => (s.txt != null ? s.txt : zhUi() ? s.zh : gloss({ zh: s.zh }) || s.task || tx('tk.step', { n: k + 1 }));   // 繁体中文界面：从简体转（gloss）；英语界面 gloss 是 null
  if (I18N) I18N.add({
    zh: {
      // 别的语言的课（tools/course/ENGINE.md §4）
      'tk.lang.h': '这门语言现在不能和岛民聊天', 'tk.lang.p': '岛民现在只会用英语聊天。学习锁里「聊天」这一项每天自动免掉。去闯关练习、每日复习和怪兽冒险吧！',
      // 别的语言的课、服务器会用这门语言聊的时候（tools/course/TALK.md §4）：原来写着「英语」「看中文」的句子的「.c」写法
      // （i18n.js 的 variant：{lang} = 在学的语言的名字；英语课不走这几句）
      'tk.prog.need.c': ' · 用语音说满 {n} 句{lang}，或者完成一个小目标', 'tk.h.book.c': '📗 课程单元 · {b}', 'tk.intro.h.c': '🗣️ 用{lang}和岛民聊天',
      'tk.intro.p.c': '按住话筒说{lang}，松开就发出去；岛民会用自己的声音回答你。每段聊天有一个小目标，拆成几个小步骤，做到一步就打一个勾，完成了有金币！听不懂就点「💡 帮帮我」或者点岛民的话看意思。',
      'tk.ready.mic.c': '按住话筒说{lang}，说完松开。点岛民说的话可以看意思。', 'tk.mic.c': '🎤 按住说{lang}', 'tk.type.ph.c': '打字聊天（{lang}）', 'tk.zh.tap.c': '点一下看意思',
      'tk.toast.done.c': '🎉 今天的聊天任务完成了！（已开口说 {n} 句{lang}）', 'tk.e.quiet.p.c': '按住话筒说{lang}，岛民就会回答你。',
      'tk.r.few.c': '这次用语音说的{lang}句子不到 3 句{typed}，目标先不算完成。下次按住话筒说吧！',
      // 评语里「更好的说法」不进每日复习的课（日语：没有读音的句子打不了分）；大地图上和面前的人随便聊的目标（别的课）
      'tk.r.tips.only': '可以这样说更好：', 'tk.dyn.goal': '和 {name} 用{lang}随便聊聊：打个招呼，问 TA 一个问题，也回答 TA 的问题。',
      // 第二轮：日语的「更好的说法」读得出来的才进复习——两条里只有一条进的时候，进的那条标 📅
      'tk.r.tips.some': '可以这样说更好（带 📅 的那句明天的每日复习里会再练）：',
      'tk.err.offline': '现在没网，连上网再来聊吧', 'tk.err.auth': 'AI 密钥不对，请告诉家长', 'tk.err.quota': 'AI 额度用完了，请告诉家长', 'tk.err.busy': 'AI 有点忙，过一会儿再试',
      'tk.err.code': '家庭口令不对，请告诉家长', 'tk.err.network': '连不上 AI 聊天，过一会儿再试；一直不行就告诉家长', 'tk.err.daily': '今天的聊天时间用完了，明天再来吧！',
      'tk.err.daily.min': '今天的聊天时间用完了。别的都能接着玩。',
      'tk.err.quest': '这个委托还没准备好，改天再来吧', 'tk.e.quest.h': '📋 还没准备好',
      'tk.err.nonpc': '没有这个岛民', 'tk.err.log': '聊天：{raw}', 'tk.err.conn': '连不上对话服务 {url}', 'tk.err.up': '连不上对话服务（{msg}）',
      'tk.prog': '🗣️ 已开口说 {a}/{b} 句', 'tk.prog.done': '🗣️ 今天已开口说 {n} 句 ✅', 'tk.prog.ok': ' · 今天的聊天任务完成了', 'tk.prog.need': ' · 用语音说满 {n} 句英语，或者完成一个小目标',
      // 首页的聊天
      'tk.card.now': ' · 📍 正在学', 'tk.card.next': '🎯 下次：{lv}', 'tk.h.book': '📗 课本话题 · {b}', 'tk.h.isle': '🏝️ 岛上的人',
      'tk.intro.h': '🗣️ 用英语和岛民聊天',
      'tk.intro.p': '按住话筒说英语，松开就发出去；岛民会用自己的声音回答你。每段聊天有一个小目标，拆成几个小步骤，做到一步就打一个勾，完成了有金币！听不懂就点「💡 帮帮我」或者点岛民的话看中文。',
      'tk.ai.line': '🤖 岛民的话和声音由 AI 生成', 'tk.warn': '还没连上对话服务。请家长点下面的「设置服务」。',
      'tk.shut.again': '再查一次', 'tk.foot.priv': '隐私政策', 'tk.foot.safe': 'AI 聊天的安全说明',
      'tk.hc.t': '请马上找人说', 'tk.hc.p': '如果你想伤害自己或别人，或者正在被人伤害，请马上找人说。我是电脑程序，帮不了这件事。在美国，随时可以打电话或发短信到 988。正在危险中，打 911。在别的国家，打当地的急救电话。也告诉一个你信任的大人。', 'tk.hc.ok': '我知道了', 'tk.hc.end': '这段聊天先停在这里。',
      'tk.foot.log': '📜 聊天记录', 'tk.foot.cfg': '⚙️ 设置服务', 'tk.concern.btn': '👪 家长看看',
      // AI 标识
      'tk.ai.spoken': '我是 AI 做的电脑角色，不是真人。', 'tk.ai.bubble': '🤖 {s}', 'tk.ai.note': 'AI 聊天可能不适合有些未成年人。', 'tk.ai.title': '岛民的话和声音由人工智能生成',
      // 聊天界面
      'tk.ready.mic': '按住话筒说英语，说完松开。点岛民说的话可以看中文。', 'tk.ready.type': '打字聊天：写好按「发送」。',
      'tk.top.free': '自由聊天 · {isle}', 'tk.top.quest': '📋 委托 · {q}', 'tk.end': '结束', 'tk.eg': '例：{s}', 'tk.step': '第 {n} 步', 'tk.st.conn': '正在连接……',
      'tk.sos': '求助的话', 'tk.help': '💡 帮帮我', 'tk.replay': '🔁 再听一遍', 'tk.slow': '🐢 慢一点', 'tk.mic': '🎤 按住说英语', 'tk.mic.on': '🔴 正在听……松开发送',
      'tk.typeopen': '⌨️ 麦克风用不了？点这里打字', 'tk.type.ph': '打字聊天（英文）', 'tk.send': '发送', 'tk.typenote': '打字的话不算「开口说」的句数，也不给金币',
      'tk.st.nomic': '用不了麦克风（没给权限或不支持），可以先打字聊。', 'tk.micfix': '🎤 去设置里打开麦克风', 'tk.st.badurl': '服务地址不对：{url}', 'tk.zh.tap': '点一下看中文',
      'tk.you.lost': '🎤（这句的字没认出来，不怪你，接着聊就行）',
      'tk.st.short': '按住久一点再说哦。', 'tk.st.nosound': '🎤 刚才麦克风没有声音，已经重新打开了：按住再说一次。', 'tk.st.think': '岛民在想……', 'tk.st.notyet': '还没连上，等一下再发。',
      'tk.toast.done': '🎉 今天的聊天任务完成了！（已开口说 {n} 句英语）', 'tk.toast.all': '🎯 小步骤全做到了！和 TA 说再见，再点「结束」', 'tk.toast.most': '🎯 小目标差不多完成了！再做一步更好，也可以点「结束」',
      'tk.zh.busy': '翻译中……', 'tk.zh.fail': '（这次没翻译出来，再点一下试试）', 'tk.st.help': '💡 岛民在想一句你可以照着说的话……', 'tk.st.eval': '聊得不错！正在给这段对话写评语……',
      'tk.toast.goal': '🎯 和 {name} 的聊天目标完成了！', 'tk.coins': '+{n} 金币', 'tk.why.def': '孩子说到了难过或不安全的事',
      // 聊完：评语页
      'tk.btn.reward': '🎁 回去领奖励', 'tk.btn.retry': '再试一次', 'tk.btn.again': '再聊一次', 'tk.btn.back': '返回', 'tk.gate.open': '🔓 今天的学习任务完成了，可以去怪兽冒险！',
      'tk.e.daily.h': '今天聊够啦', 'tk.e.fail.h': '⚠️ 没连上', 'tk.e.raw': '（给家长看：{raw}）', 'tk.e.quiet.h': '这次没说话哦', 'tk.e.quiet.p': '按住话筒说英语，岛民就会回答你。',
      'tk.left': '今天还能聊 {n} 分钟', 'tk.time': '这次聊了 {n} 秒',
      'tk.r.all': '🎯 目标完成！每一步都做到了', 'tk.r.most': '🎯 目标完成！（差 1 步也算完成）', 'tk.r.speak': '要开口说才算哦', 'tk.r.near': '还差一点点，下次试试把小步骤都说到',
      'tk.r.few': '这次用语音说的英语句子不到 3 句{typed}，目标先不算完成。下次按住话筒说吧！', 'tk.r.typed': '（打字的不算）',
      'tk.r.ai': '🤖 评语由 AI 生成', 'tk.r.noai': '这次没来得及写评语，不过这段聊天算数，已经记下来了！', 'tk.r.tips': '可以这样说更好（明天的每日复习里会再练）：',
      'tk.r.coins': '🪙 +{n} 金币', 'tk.r.q.done': '📋 委托完成了！回到冒险里，{name} 有奖励给你', 'tk.r.q.not': '📋 委托还没完成：把小步骤都说到，再来试一次',
      'tk.r.late.h': '聊完啦！这段聊天算数 👍', 'tk.r.late.p': '这次评语没来得及写完（可能是网络慢），不过你开口说的句子已经记下来了。',
      'tk.r.concern': '💛 如果你遇到了难过或者不安全的事，记得马上告诉爸爸妈妈或者老师。',
      // 照着说（零基础）：话筒上面那张卡片
      'tk.say.h': '💬 照着说', 'tk.say.ok': '✓ 做到了！', 'tk.say.on': '💬 给我一句能说的', 'tk.say.off': '收起「照着说」', 'tk.say.play': '听一遍', 'tk.say.slow': '慢一点听',
      'tk.say.sos': '🆘 听不懂 / 答不上来', 'tk.say.sos.h': '🆘 听不懂、答不上来就说', 'tk.say.short': '✂️ 说短一点的', 'tk.say.full': '📝 说完整的', 'tk.say.next': '⏭ 先说下一句',
      'tk.say.other': '🔄 换一句', 'tk.say.back': '↩ 回到这一步', 'tk.say.end': '🎯 就聊到这里', 'tk.say.done': '和 TA 说声再见，就可以结束了',
      'tk.adv.go': '🏝️ 去怪兽冒险', 'tk.adv.p': '小课学完了，也和岛民聊过了：去冒险里用一用学过的词吧！',
      // 口语题的识别
      'tk.asr.wait': '🎤 准备话筒……', 'tk.asr.say': '🎤 请说……', 'tk.asr.hear': '🎤 在听……', 'tk.asr.busy': '🎧 识别中……',
      // 口语题用的是哪个识别（iPhone 的本机识别 / 云端识别）：设置页、开口前的小检查、周报诊断一行、家长须知。不写是哪家的
      'tk.sr.env': '✅ 口语自动打分：本机识别（用 iPhone 自带的语音识别在手机上听写，不用联网、不用登录；手机用不了时改用云端识别）',
      'tk.sr.chk.dev': '麦克风没问题！口语题用本机识别：在这台手机上听写，不用联网。', 'tk.sr.chk.cloud': '（口语识别：云端，要联网）',
      'tk.sr.rp': ' · 口语识别：本机 {a} 次、云端 {b} 次，本机说完约 {s} 秒出分',
      'tk.pv.dev': '<li>iPhone 上的口语题先用 iPhone 自带的语音识别，<b>在这台手机上</b>把说的话写成文字来打分，认出来了这段声音就<b>不上传</b>；这台手机用不了本机识别（不支持、没允许），或者这一次没认出来时，这一句才按上面那样发出去识别。</li>',
      // 家长：设置服务、聊天记录、家长看看、家长须知
      'tk.cfg.why': '改 AI 密钥', 'tk.cfg.key': '家长设置：阿里云百炼 API Key（只存在这台手机里，用来和岛民聊天）\n已经设置过的话，留空就是不改；填 clear 删除',
      'tk.cfg.ok': '✅ 已连上阿里云，可以和岛民聊天了', 'tk.cfg.nokey': '还没有设置密钥',
      'tk.cfg.url': '对话服务地址（家长填）：\n例如 wss://你的服务器域名 ；本机试用填 ws://localhost:8787\n留空恢复默认', 'tk.cfg.code': '家庭口令（服务没设口令就留空）：',
      'tk.cfg.now': '对话服务：{url}', 'tk.cfg.none': '未设置',
      'tk.log.me': '我：', 'tk.log.who': '{name}：', 'tk.log.typed': '（打字）', 'tk.log.voice': ' · 开口 {n} 句', 'tk.log.none': '还没有聊天记录。', 'tk.log.p': '最近 30 次，只存在这台设备上。',
      'tk.concern.p': '孩子在聊天里说到难过、被欺负、害怕或有危险时，这段聊天会标出来（AI 判断，加上本机查关键词，可能有误报）。岛民会提醒孩子马上告诉家长或老师。',
      'tk.concern.seen': '✅ 家长看过了', 'tk.concern.none': '没有需要注意的聊天。',
      'tk.pv.h': 'ℹ️ 家长须知：AI 聊天',
      'tk.pv.s1': '<li>岛民的话和声音、口语打分都由<b>人工智能（AI）生成</b>。聊天页顶上一直写着「{l}」，每段聊天开头也会先写明对面是 AI，不是真人。</li>',
      'tk.pv.s2': '<li>聊天、口语打分时，孩子说话的<b>声音和识别出来的文字</b>直接从这台手机发到阿里云，用的是<b>您自己的阿里云账号和密钥</b>（费用也由阿里云直接向您收）。开发者<b>收不到</b>这些声音和文字，也没有服务器存它们。</li>',
      'tk.pv.role': '<li>岛民只扮演游戏角色、只聊游戏和日常的话题，不会问真名、学校、住址、电话。孩子认真问「你是真人吗」，岛民会说自己是<b>电脑做的游戏角色</b>。</li>',
      'tk.pv.safe': '<li>孩子说到难过、被欺负、害怕或有危险时，岛民会认真回应、提醒他马上告诉家长或老师，这段聊天会标出来，家长在「👪 家长看看」里输密码能看全文，周报上也会提示。</li>',
      'tk.pv.s5': '<li>聊天记录、岛民记住的小事都<b>只存在这台手机里</b>（聊天记录最近 30 段），卸载 App 就全部删掉。每天最多聊 {n} 分钟。</li>',
      'tk.pv.name': '<li>给主角起名时请用<b>游戏昵称</b>，不要用真名。</li>',
      'tk.pv.w1': '<li>和岛民聊天、口语题打分时，孩子说话的<b>声音和识别出来的文字</b>会发到<b>阿里云百炼</b>做语音识别、对话和打分。安卓 APK 直接连阿里云；网页版经过家里的中转服务。</li>',
      'tk.pv.w4': '<li>聊天记录存在这台手机里（最近 30 段）；网页版的中转服务也会存一份，<b>保留 90 天</b>后自动删掉。</li>',
      'tk.pv.w5': '<li>岛民会记住孩子在游戏里说过的小事（比如喜欢画画、有一只火怪兽），下次聊天提起来——<b>只存在这台手机里</b>，不记真名、学校、住址。</li>',
      'tk.pv.doc': '📄 儿童隐私说明（全文）', 'tk.pv.forget': '🧹 让岛民忘掉以前聊过的事', 'tk.forgot': '岛民忘掉以前聊过的事了',
      // 让人多用 AI（2026-12-21，任务单 B）：上完课去用一用、今天的话题、聊完的成绩单。另外五种语言在 tools/i18n/<语言>/more-ai.json
      'tk.top.use': '📗 用上刚学的句子', 'tk.use.goal': '和 {name} 聊几句，把刚学的句子用上。', 'tk.top.topic': '💬 今天的话题 · {t}',
      'tk.tp.h': '💬 今天的话题', 'tk.tp.lesson': '聊聊刚学的：{t}', 'tk.tp.bag': '你篮子里的 {t}', 'tk.tp.mon': '你的伙伴 {t}', 'tk.tp.isle': '岛上的一天',
      'tk.tp.who': '和 {name} 聊聊', 'tk.tp.pay': '用语音说满 {n} 句：🪙 {c}', 'tk.tp.paid': '今天的话题奖励领过了',
      'tk.rc.h': '📋 这次的成绩单', 'tk.rc.said': '用语音说了 {n} 句', 'tk.rc.said0': '这次还没用语音说出整句',
      'tk.rc.used': '用上的词：{w}', 'tk.rc.new': '其中第一次用上的：{w}', 'tk.rc.newall': '这些词都是第一次用上', 'tk.rc.none': '卡片上的词这次还没用上', 'tk.rc.sep': '、',
      'tk.r.topic': '💬 今天的话题聊完了：🪙 +{n} 金币', 'tk.r.topic.not': '💬 用语音说满 {n} 句，就能拿到今天的话题奖励',
    },
    en: {
      'tk.lang.h': 'Islander chat is not available in this language right now', 'tk.lang.p': 'Right now the islanders can only chat in English. The "chat" part of the study lock is skipped every day. Try Practice, Daily review and the Monster Adventure!',
      'tk.prog.need.c': { one: ' · Say {n} {lang} line aloud, or finish a chat goal', other: ' · Say {n} {lang} lines aloud, or finish a chat goal' },
      'tk.h.book.c': '📗 Course units · {b}', 'tk.intro.h.c': '🗣️ Chat with islanders in {lang}',
      'tk.intro.p.c': 'Hold the mic and speak {lang}, then let go to send. Each islander answers in their own voice. Every chat has a goal with a few small steps: you get a tick for each step, and coins when you finish! If you get stuck, tap "💡 Help me", or tap what the islander said to see what it means.',
      'tk.ready.mic.c': 'Hold the mic and speak {lang}. Let go when you finish.', 'tk.mic.c': '🎤 Hold to speak {lang}', 'tk.type.ph.c': 'Type in {lang}',
      'tk.zh.tap.c': 'Tap to see what it means',
      'tk.toast.done.c': { one: '🎉 Today\'s chat task is done! (You said {n} {lang} line)', other: '🎉 Today\'s chat task is done! (You said {n} {lang} lines)' },
      'tk.e.quiet.p.c': 'Hold the mic and speak {lang}, and the islander will answer you.',
      'tk.r.few.c': 'You spoke fewer than 3 {lang} lines this time{typed}, so the goal does not count yet. Next time, hold the mic and talk!',
      'tk.r.tips.only': 'A better way to say it:', 'tk.dyn.goal': 'Chat with {name} in {lang}: say hello, ask them a question, and answer their questions.',
      'tk.r.tips.some': 'A better way to say it (you\'ll practise the one marked 📅 in tomorrow\'s Daily review):',
      'tk.err.offline': 'You\'re offline. Connect to the internet, then come back to chat', 'tk.err.auth': 'The AI key is wrong. Please ask a parent or check Settings',
      'tk.err.quota': 'The AI credit has run out. Please ask a parent or check Settings', 'tk.err.busy': 'The AI is a bit busy. Try again in a moment',
      'tk.err.code': 'The family code is wrong. Please ask a parent', 'tk.err.network': 'Can\'t reach AI chat. Try again in a moment; if it keeps happening, ask a parent',
      'tk.err.daily': 'Today\'s chat time is used up. Come back tomorrow!',
      'tk.err.daily.min': 'That\'s all the chat time for today. Everything else is still open.',
      'tk.err.quest': 'This request isn\'t ready yet. Come back another day!', 'tk.e.quest.h': '📋 Not ready yet',
      'tk.err.nonpc': 'No such islander', 'tk.err.log': 'Chat: {raw}', 'tk.err.conn': 'Can\'t connect to the chat service {url}', 'tk.err.up': 'Can\'t connect to the chat service ({msg})',
      'tk.prog': '🗣️ Lines spoken: {a}/{b}', 'tk.prog.done': { one: '🗣️ Spoke {n} line today ✅', other: '🗣️ Spoke {n} lines today ✅' },
      'tk.prog.ok': ' · Today\'s chat task is done', 'tk.prog.need': { one: ' · Say {n} English line aloud, or finish a chat goal', other: ' · Say {n} English lines aloud, or finish a chat goal' },
      'tk.card.now': ' · 📍 Studying now', 'tk.card.next': '🎯 Next: {lv}', 'tk.h.book': '📗 Textbook topics · {b}', 'tk.h.isle': '🏝️ Islanders',
      'tk.intro.h': '🗣️ Chat with islanders in English',
      'tk.intro.p': 'Hold the mic and speak English, then let go to send. Each islander answers in their own voice. Every chat has a goal with a few small steps: you get a tick for each step, and coins when you finish! If you get stuck, tap "💡 Help me".',
      'tk.ai.line': '🤖 The islanders\' words and voices are made by AI', 'tk.warn': 'Not connected to the chat service yet. A parent can tap "⚙️ Chat service" below.',
      'tk.shut.again': 'Check again', 'tk.foot.priv': 'Privacy Policy', 'tk.foot.safe': 'Safety in AI chat',
      'tk.hc.t': 'Please talk to a person now', 'tk.hc.p': 'If you are thinking about hurting yourself or someone else, or someone is hurting you, please talk to a person now. I am a computer program and cannot help with this. In the United States, call or text 988 at any time. If you are in danger right now, call 911. In other countries, call your local emergency number. Tell an adult you trust, too.', 'tk.hc.ok': 'OK', 'tk.hc.end': 'This chat stops here.',
      'tk.foot.log': '📜 Chat log', 'tk.foot.cfg': '⚙️ Chat service', 'tk.concern.btn': '👪 Parent check',
      'tk.ai.spoken': 'I\'m a computer character run by AI, not a real person.', 'tk.ai.bubble': '🤖 {s}', 'tk.ai.note': 'AI chat may not suit some people under 18.', 'tk.ai.title': 'The islanders\' words and voices are made by AI',
      'tk.ready.mic': 'Hold the mic and speak English. Let go when you finish.', 'tk.ready.type': 'Typing chat: write your message and tap "Send".',
      'tk.top.free': 'Free chat · {isle}', 'tk.top.quest': '📋 Request · {q}', 'tk.end': 'End', 'tk.eg': 'e.g. {s}', 'tk.step': 'Step {n}', 'tk.st.conn': 'Connecting…',
      'tk.sos': 'Phrases for help', 'tk.help': '💡 Help me', 'tk.replay': '🔁 Hear it again', 'tk.slow': '🐢 Slower', 'tk.mic': '🎤 Hold to speak English', 'tk.mic.on': '🔴 Listening… let go to send',
      'tk.typeopen': '⌨️ Mic not working? Tap here to type', 'tk.type.ph': 'Type in English', 'tk.send': 'Send', 'tk.typenote': 'Typed lines don\'t count as spoken lines and don\'t earn coins',
      'tk.st.nomic': 'Can\'t use the microphone (no permission, or not supported). You can type for now.', 'tk.micfix': '🎤 Turn on the mic in Settings', 'tk.st.badurl': 'Wrong service address: {url}',
      'tk.zh.tap': 'Tap to translate',
      'tk.you.lost': '🎤 (The words of this one did not come through. It was not you, just keep talking)',
      'tk.st.short': 'Hold it a little longer while you speak.', 'tk.st.nosound': '🎤 The microphone gave no sound just now. It has been reopened: hold the button and say it again.', 'tk.st.think': 'The islander is thinking…', 'tk.st.notyet': 'Not connected yet. Wait a moment, then send.',
      'tk.toast.done': { one: '🎉 Today\'s chat task is done! (You said {n} English line)', other: '🎉 Today\'s chat task is done! (You said {n} English lines)' },
      'tk.toast.all': '🎯 You did every step! Say goodbye, then tap "End"', 'tk.toast.most': '🎯 Goal almost done! One more step is even better, or tap "End"',
      'tk.zh.busy': 'Translating…', 'tk.zh.fail': '(Could not translate this time. Tap again to try.)', 'tk.st.help': '💡 The islander is thinking of a line you can copy…',
      'tk.st.eval': 'Nice chat! Writing comments on it…',
      'tk.toast.goal': '🎯 Chat goal with {name} done! ', 'tk.coins': { one: '+{n} coin', other: '+{n} coins' }, 'tk.why.def': 'The child talked about something sad or unsafe',
      'tk.btn.reward': '🎁 Go back for your reward', 'tk.btn.retry': 'Try again', 'tk.btn.again': 'Chat again', 'tk.btn.back': 'Back',
      'tk.gate.open': '🔓 Today\'s study tasks are done. Time for a Monster Adventure!',
      'tk.e.daily.h': 'That\'s enough chat for today', 'tk.e.fail.h': '⚠️ Couldn\'t connect', 'tk.e.raw': '(For parents: {raw})', 'tk.e.quiet.h': 'You didn\'t say anything this time',
      'tk.e.quiet.p': 'Hold the mic and speak English, and the islander will answer you.',
      'tk.left': { one: '{n} minute of chat left today', other: '{n} minutes of chat left today' }, 'tk.time': { one: 'This chat: {n} second', other: 'This chat: {n} seconds' },
      'tk.r.all': '🎯 Goal done! You did every step', 'tk.r.most': '🎯 Goal done! (One step missing still counts)', 'tk.r.speak': 'You need to speak for it to count',
      'tk.r.near': 'Almost there! Next time, try to do all the small steps',
      'tk.r.few': 'You spoke fewer than 3 English lines this time{typed}, so the goal does not count yet. Next time, hold the mic and talk!', 'tk.r.typed': ' (typed lines don\'t count)',
      'tk.r.ai': '🤖 Comments made by AI', 'tk.r.noai': 'There was no time to write comments this time, but this chat still counts. It has been saved!',
      'tk.r.tips': 'A better way to say it (you\'ll practise it in tomorrow\'s Daily review):',
      'tk.r.coins': { one: '🪙 +{n} coin', other: '🪙 +{n} coins' }, 'tk.r.q.done': '📋 Request done! Go back to your adventure: {name} has a reward for you',
      'tk.r.q.not': '📋 Request not done yet: do all the small steps, then try again',
      'tk.r.late.h': 'Chat over! This chat counts 👍', 'tk.r.late.p': 'There was no time to finish the comments (maybe the network is slow), but the lines you said have been saved.',
      'tk.r.concern': '💛 If something sad or unsafe is happening to you, tell a parent or a teacher right away.',
      'tk.say.h': '💬 Say this', 'tk.say.ok': '✓ You did it!', 'tk.say.on': '💬 Give me a line to say', 'tk.say.off': 'Hide "Say this"', 'tk.say.play': 'Listen', 'tk.say.slow': 'Listen slowly',
      'tk.say.sos': '🆘 I don\'t get it', 'tk.say.sos.h': '🆘 When you don\'t understand, say', 'tk.say.short': '✂️ A shorter one', 'tk.say.full': '📝 The full line', 'tk.say.next': '⏭ Next line first',
      'tk.say.other': '🔄 Another one', 'tk.say.back': '↩ Back to this step', 'tk.say.end': '🎯 Finish here', 'tk.say.done': 'Say goodbye, and then you can finish',
      'tk.adv.go': '🏝️ Go on an adventure', 'tk.adv.p': 'You finished the small lessons and had a chat. Now use your words in the adventure!',
      'tk.asr.wait': '🎤 Getting the mic ready…', 'tk.asr.say': '🎤 Speak now…', 'tk.asr.hear': '🎤 Listening…', 'tk.asr.busy': '🎧 Recognising…',
      'tk.sr.env': '✅ Automatic speaking score: on-device recognition (the iPhone\'s own speech recognition writes down what you say on this phone; no internet or sign-in needed. If it can\'t be used, cloud recognition is used instead)',
      'tk.sr.chk.dev': 'The microphone works! Speaking questions use on-device recognition: it all happens on this phone, no internet needed.', 'tk.sr.chk.cloud': ' (Speech recognition: cloud, needs internet)',
      'tk.sr.rp': ' · Speech recognition: on device {a}, cloud {b}; on device the score comes about {s}s after you stop',
      'tk.pv.dev': '<li>On iPhone, speaking questions first use the iPhone\'s own speech recognition to write down what was said <b>on this phone</b>; when that works, the audio is <b>not uploaded</b>. If this phone can\'t use on-device recognition (not supported, or not allowed), or it didn\'t catch that answer, that one answer is sent out for recognition as described above.</li>',
      'tk.cfg.why': 'Change the AI key', 'tk.cfg.key': 'Parent Settings: Alibaba Cloud Model Studio API key (kept only on this phone, used to chat with islanders)\nIf a key is already set, leave this empty to keep it; type clear to delete it',
      'tk.cfg.ok': '✅ Connected to Alibaba Cloud. You can chat with the islanders now', 'tk.cfg.nokey': 'No key set yet',
      'tk.cfg.url': 'Chat service address (for parents):\nfor example wss://your-server-domain ; to try it on this computer, use ws://localhost:8787\nLeave empty to go back to the default',
      'tk.cfg.code': 'Family code (leave empty if the service has none):', 'tk.cfg.now': 'Chat service: {url}', 'tk.cfg.none': 'not set',
      'tk.log.me': 'Me: ', 'tk.log.who': '{name}: ', 'tk.log.typed': ' (typed)', 'tk.log.voice': { one: ' · {n} line spoken', other: ' · {n} lines spoken' }, 'tk.log.none': 'No chats yet.',
      'tk.log.p': 'The last 30 chats, kept only on this device.',
      'tk.concern.p': 'If the child talks about feeling sad, being bullied, being scared or being in danger, that chat is marked (judged by AI plus a keyword check on this device, so there may be false alarms). The islander reminds the child to tell a parent or teacher right away.',
      'tk.concern.seen': '✅ A parent has seen this', 'tk.concern.none': 'No chats need checking.',
      'tk.pv.h': 'ℹ️ Notes for parents: AI chat',
      'tk.pv.s1': '<li>The islanders\' words and voices, and speech scoring, are <b>made by artificial intelligence (AI)</b>. The top of the chat page always says "{l}", and every chat starts by saying that this is an AI, not a real person.</li>',
      'tk.pv.s2': '<li>During chats and speech scoring, the child\'s <b>voice and the recognised text</b> go straight from this phone to Alibaba Cloud, using <b>your own Alibaba Cloud account and key</b> (Alibaba Cloud bills you directly). The developer <b>never receives</b> this voice or text, and no server stores it.</li>',
      'tk.pv.role': '<li>Islanders only play game characters and only talk about the game and everyday topics. They never ask for a real name, school, address or phone number. If the child seriously asks "Are you a real person?", the islander says it is <b>a game character made by a computer</b>.</li>',
      'tk.pv.safe': '<li>If the child talks about feeling sad, being bullied, being scared or being in danger, the islander takes it seriously and reminds them to tell a parent or teacher right away. That chat is marked: in "👪 Parent check", enter the parent PIN to read all of it. The Weekly report shows a note too.</li>',
      'tk.pv.s5': { one: '<li>The chat log and the small things islanders remember are <b>kept only on this phone</b> (the last 30 chats). Uninstalling the app deletes all of it. Chat time is at most {n} minute a day.</li>',
        other: '<li>The chat log and the small things islanders remember are <b>kept only on this phone</b> (the last 30 chats). Uninstalling the app deletes all of it. Chat time is at most {n} minutes a day.</li>' },
      'tk.pv.name': '<li>Please use a <b>game nickname</b> for the player, not a real name.</li>',
      'tk.pv.w1': '<li>When the child chats with islanders or speaking questions are scored, the child\'s <b>voice and the recognised text</b> are sent to <b>Alibaba Cloud Model Studio</b> for speech recognition, chat and scoring. The Android app connects to Alibaba Cloud directly; the web version goes through the family\'s own relay service.</li>',
      'tk.pv.w4': '<li>The chat log is kept on this phone (the last 30 chats). The web version\'s relay service also keeps a copy, which is <b>deleted automatically after 90 days</b>.</li>',
      'tk.pv.w5': '<li>Islanders remember small things the child said in the game (for example, likes drawing, has a fire monster) and bring them up next time. This is <b>kept only on this phone</b>; real names, schools and addresses are never kept.</li>',
      'tk.pv.doc': '📄 Children\'s privacy notice (full text)', 'tk.pv.forget': '🧹 Make the islanders forget past chats', 'tk.forgot': 'The islanders have forgotten past chats',
      'tk.top.use': '📗 Use what you just learned', 'tk.use.goal': 'Chat with {name} and use the sentences you just learned.', 'tk.top.topic': '💬 Today\'s topic · {t}',
      'tk.tp.h': '💬 Today\'s topic', 'tk.tp.lesson': 'What you just learned: {t}', 'tk.tp.bag': 'The {t} in your basket', 'tk.tp.mon': 'Your partner {t}', 'tk.tp.isle': 'A day on the island',
      'tk.tp.who': 'Chat with {name}', 'tk.tp.pay': { one: 'Say {n} sentence out loud: 🪙 {c}', other: 'Say {n} sentences out loud: 🪙 {c}' }, 'tk.tp.paid': 'Today\'s topic reward is collected',
      'tk.rc.h': '📋 How this chat went', 'tk.rc.said': { one: 'You said {n} sentence out loud', other: 'You said {n} sentences out loud' }, 'tk.rc.said0': 'No full sentences out loud this time',
      'tk.rc.used': 'Words you used: {w}', 'tk.rc.new': 'First time using: {w}', 'tk.rc.newall': 'All of them for the first time', 'tk.rc.none': 'You didn\'t use the word cards this time', 'tk.rc.sep': ', ',
      'tk.r.topic': { one: '💬 Today\'s topic done: 🪙 +{n} coin', other: '💬 Today\'s topic done: 🪙 +{n} coins' },
      'tk.r.topic.not': { one: '💬 Say {n} sentence out loud to get today\'s topic reward', other: '💬 Say {n} sentences out loud to get today\'s topic reward' },
    },
  });

  // ---------- 聊天界面新加元素的样式（style.css 不归这个文件管，只补 .tk-* 的新东西） ----------
  (function css() {
    if (document.getElementById('tk-css')) return;
    const s = document.createElement('style'); s.id = 'tk-css';
    s.textContent = [
      '.tk-cnt{align-self:flex-start;margin-top:3px;font-size:12px;font-weight:800;color:var(--lagoon-d,#095e66);background:#e3f4f1;border-radius:10px;padding:1px 8px}',
      '.tk-cnt.ok{color:#1f8650;background:#dcf5e6}',
      // 聊完的成绩单、今天的话题那张卡片（2026-12-21）
      '.tk-rc{margin:8px 0;padding:8px 12px;background:#f1faf6;border-radius:12px;text-align:left}',
      '.tk-rc b{display:block;margin-bottom:2px}',
      '.tk-rc ul{margin:0;padding-left:1.2em}',
      '.tk-rc li{margin:2px 0}',
      '.tk-topic{display:flex;align-items:center;gap:10px;width:100%;border:0;border-radius:14px;background:#fff7e0;box-shadow:0 2px 0 #f0dca0;padding:10px 12px;margin:0 0 10px;font:inherit;color:inherit;text-align:left;cursor:pointer}',
      '.tk-topic img{width:44px;height:44px;border-radius:50%;flex:none;background:#fff}',
      '.tk-topic .tk-tt{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}',
      '.tk-topic small{color:#6d4c00}',
      '.tk-gt{font-weight:700}',
      '.tk-lv{font-style:normal;font-size:12px;background:#fff;color:#9a6b00;border-radius:8px;padding:0 6px;box-shadow:0 1px 0 #f0dca0;margin-right:2px}',
      '.tk-steps{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:2px}',
      '.tk-steps li{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 6px;cursor:pointer;padding:1px 2px;border-radius:8px}',
      '.tk-steps li i{font-style:normal;width:1.4em;text-align:center;flex:none}',
      '.tk-steps li span{flex:1;min-width:0}',
      '.tk-steps li small{flex-basis:100%;padding-left:2em;color:#6d4c00;font-weight:700}',
      '.tk-steps li.ok span{color:#1f8650}',
      '.tk-steps li.ok i{animation:tk-pop .45s ease-out}',
      '@keyframes tk-pop{0%{transform:scale(.4)}70%{transform:scale(1.4)}100%{transform:scale(1)}}',
      '.tk-w{flex:none;white-space:nowrap;border:0;background:#fff;border-radius:10px;padding:2px 8px;font:inherit;font-size:13px;color:#6d4c00;box-shadow:0 2px 0 #f0dca0;cursor:pointer}',
      // 竖屏：词卡排成一行左右滑，给对话留地方（横屏时目标在左边一栏，照常换行）
      '.tk-ov .tk-goal .tk-words{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;padding-bottom:3px}',
      '.tk-ov .tk-goal .tk-words::-webkit-scrollbar{display:none}',
      '.tk-w small{margin-left:4px;color:#9a7b3a;font-size:12px}',
      '.tk-w.hit{background:#dcf5e6;color:#1f8650;box-shadow:0 2px 0 #9ed8b4}',
      '.tk-w.hit::before{content:"✓ "}',
      '.tk-b.npc.tap{cursor:pointer}',
      // 别的语言的课（日语、中文）：示范句、词卡、开场白上面的读音——聊天界面里字小，读音放大一点才看得清（浏览器默认是一半大）
      // 每块之间留一点空（中文的拼音比字宽，挨着会连成一串）
      '.tk-ov rt{font-size:.66em;font-weight:400;line-height:1.2}',
      '.tk-ov .tk-steps li small rt,.tk-ov .tk-w rt{font-size:.74em}',
      '.tk-ov ruby{margin:0 .14em}',
      '.tk-b .tk-zh{display:block;margin-top:4px;padding-top:4px;border-top:1px dashed var(--line,#d3e6e2);color:var(--ink-2,#4a6478);font-size:14px}',
      '.tk-b.you.wait{opacity:.72}',   // 还没定下来的字（正在说、或者在等最后的听写结果）：淡一点
      '.tk-b.you.typed{background:#5f8f89}',
      '.tk-b.you.typed::after{content:" ⌨️";font-size:12px}',
      '.tk-tools{display:flex;gap:6px;justify-content:center;flex-wrap:wrap}',
      '.tk-tools button{border:0;border-radius:12px;padding:6px 10px;background:var(--card,#fff);box-shadow:0 3px 0 var(--line,#d3e6e2);font:inherit;font-size:14px;font-weight:700;color:var(--ink,#12304a);cursor:pointer}',
      '.tk-tools button:disabled{opacity:.45}',
      '.tk-typeopen{border:0;background:none;color:var(--ink-2,#4a6478);font:inherit;font-size:13px;text-decoration:underline;cursor:pointer;padding:2px}',
      '.tk-typenote{color:var(--ink-3,#7d93a3);font-size:12px;text-align:center}',
      '.tk-steps-r{text-align:left;width:100%;box-sizing:border-box;list-style:none;padding:8px 12px;margin:4px 0;background:var(--card,#fff);border-radius:14px;box-shadow:0 3px 0 var(--line,#d3e6e2);font-size:14px}',
      '.tk-note{color:var(--ink-2,#4a6478);font-size:13px}',
      '.tk-prog{margin:6px 0 0;font-weight:800;color:var(--lagoon-d,#095e66)}',
      '.tk-prog.ok{color:#1f8650}',
      '.tk-concern{border:2px solid #ffb74d;border-radius:12px;padding:8px 10px;margin:8px 0;background:#fff8ee;text-align:left}',
      '.tk-concern .why{color:#8a4b00;font-weight:700}',
      '.tk-lr .typed::after{content:attr(data-typed);color:var(--ink-3,#7d93a3);font-size:12px}',   // 「（打字）」按界面语言：turnsHTML 写在 data-typed 里
      '.tk-notice{text-align:left;font-size:14px;line-height:1.55}',
      '.tk-notice li{margin:4px 0}',
      '.tk-badge{display:inline-block;min-width:1.4em;margin-left:4px;border-radius:9px;background:#ff7043;color:#fff;font-size:12px;line-height:1.4em;text-align:center}',
      '.tk-raw{color:var(--ink-3,#7d93a3);font-size:12px;word-break:break-all}',
      // AI 标识：聊天页顶上的小标签、开头那句提示、首页聊天介绍里的一行
      '.tk-ai{align-self:flex-start;margin-top:2px;font-size:11px;font-weight:800;color:#4b3d8f;background:#efeaff;border-radius:8px;padding:1px 7px}',
      '.tk-b.sys{align-self:center;max-width:94%;background:#f3f0ff;color:#4b3d8f;font-size:13px;line-height:1.45;text-align:center;border-radius:12px;padding:6px 10px}',
      '.tk-ai-line{margin:4px 0 0;font-size:12px;color:var(--ink-3,#7d93a3)}',
      // 照着说：话筒上面一张安静的卡片（一句话 + 意思 + 听 / 慢）。开着时竖屏的小步骤收成一排小牌子（这一步要做什么写在卡片上），给对话留地方
      '.tk-lnk{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:0 12px}',
      '.tk-say-on{border:0;border-radius:12px;min-height:34px;padding:4px 12px;background:#e3f4f1;color:var(--lagoon-d,#095e66);font:inherit;font-size:13px;font-weight:800;cursor:pointer}',
      '.tk-say{flex:none;margin-top:4px;padding:7px 10px 8px 12px;border-radius:16px;background:#eaf7f3;box-shadow:inset 0 0 0 2px #bfe5db;transition:background .2s}',
      '.tk-say[hidden],.tk-say-on[hidden]{display:none}',
      '.tk-say-h{display:flex;align-items:center;gap:6px;min-height:28px;font-size:13px;line-height:1.3;color:var(--ink-2,#4a6478)}',
      '.tk-say-h b{flex:none;color:var(--lagoon-d,#095e66)}',
      '.tk-say-h span{flex:1;min-width:0}',
      '.tk-say-x{flex:none;width:34px;height:34px;margin:-3px -6px -3px 0;border:0;background:none;font:inherit;font-size:15px;color:var(--ink-3,#7d93a3);cursor:pointer}',
      '.tk-say-r{display:flex;align-items:center;gap:8px}',
      '.tk-say-t{flex:1;min-width:0}',
      '.tk-say-s{font-size:20px;font-weight:800;line-height:1.3;color:var(--ink,#12304a);overflow-wrap:anywhere}',
      '.tk-say-s:has(ruby){line-height:1.75}',
      '.tk-say-m{font-size:14px;line-height:1.35;color:var(--ink-2,#4a6478)}',
      '.tk-say-b{flex:none;display:flex;gap:6px}',
      '.tk-say-b button{width:42px;height:42px;border:0;border-radius:50%;background:#fff;box-shadow:0 3px 0 #bfe5db;font-size:18px;line-height:1;cursor:pointer}',
      '.tk-say-f{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}',
      '.tk-say-f button{border:0;border-radius:12px;min-height:34px;padding:4px 10px;background:#fff;box-shadow:0 2px 0 #bfe5db;font:inherit;font-size:13px;font-weight:700;color:var(--ink,#12304a);cursor:pointer}',
      '.tk-say-f button.hot{background:#fff3cd;box-shadow:0 2px 0 #ecd48a;color:#6d4c00}',
      '.tk-say.ok{background:#dcf5e6;box-shadow:inset 0 0 0 2px #7fcf9f}',
      '.tk-say.ok .tk-say-h b{color:#1f8650;font-size:15px}',
      // 打字框打开了：卡片收成一小条（话和意思）；正在打字（键盘弹着）时不显示
      '.tk-box.typing .tk-say-h,.tk-box.typing .tk-say-f{display:none}',
      '.tk-box.typing .tk-say-s{font-size:16px}',
      '.tk-box.typing .tk-say-m{font-size:12px}',
      '.tk-box.typing.say-on .tk-tools{flex-wrap:nowrap;gap:5px}.tk-box.typing.say-on .tk-tools button{padding-left:8px;padding-right:8px;font-size:13px;white-space:nowrap}',   // 多了 🆘：英语界面的小手机也排一行
      '.tk-box:has(#tk-in:focus) .tk-say{display:none}',
      '.say-on .tk-steps li.now span{font-weight:700;color:var(--lagoon-d,#095e66)}',
      '@media (orientation: portrait){.tk-box.say-on{height:min(calc(100% - env(safe-area-inset-top,0px)),880px)}}',
      '@media (orientation: portrait),(min-height: 601px){.say-on .tk-steps{display:flex;flex-wrap:wrap;gap:5px 6px;counter-reset:tks}.tk-ov .say-on .tk-steps li{counter-increment:tks;position:relative;flex-wrap:nowrap;gap:2px;background:#fff;border-radius:10px;padding:0 7px 0 10px}.say-on .tk-steps li::before{content:counter(tks);font-weight:800;color:#6d4c00}.say-on .tk-steps li.now{box-shadow:0 0 0 2px #2e9e8f}.say-on .tk-steps li span,.tk-ov .say-on .tk-steps li small{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);padding:0;white-space:nowrap}}',
      '.tk-btns.adv{flex-wrap:wrap;justify-content:center}',
      '.tk-btns.adv small{flex-basis:100%;text-align:center;color:var(--ink-2,#4a6478);font-size:14px}',
      '.tk-btns.adv .btn.sun{flex:1 0 100%}',
      // 横屏：「按住说英语」是最要紧的按钮，不能被工具按钮挤成两行的小按钮；「点这里打字」的链接单独一行放右边
      '@media (orientation: landscape) and (max-height: 600px){.tk-ctl{flex-wrap:wrap}.tk-tools{flex:none}.tk-typenote{flex-basis:100%}.tk-typeopen{flex-basis:100%;text-align:right}.tk-mic{min-width:200px;white-space:nowrap}.tk-ov .tk-goal .tk-words{display:grid;grid-auto-flow:column;grid-template-rows:repeat(2,auto);grid-auto-columns:max-content;justify-content:start;overflow-x:auto;overflow-y:hidden}.tk-ov .tk-gt{font-size:14px;line-height:1.3}.tk-ov .tk-steps{margin-top:4px;gap:0}}',
      // 横屏矮屏幕：词卡排成两行、左右滑（2026-12-21 老板截图：一行一行往下排，目标卡比左边一栏高，卡片滚下去、最上面那步被切掉一半；云端模式顶上还多一行「AI 今天还剩」）
      '@media (orientation: landscape) and (max-height: 600px){.tk-lnk{flex-basis:100%;justify-content:flex-end}.tk-lnk .tk-typeopen{flex-basis:auto}.tk-box.say-on{grid-template-rows:auto minmax(0,1fr) auto auto auto}.say-on .tk-goal{grid-row:2/6}.say-on .tk-ctl{grid-row:5}.tk-say{grid-column:2;grid-row:4;display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;column-gap:8px;padding:4px 10px 6px 12px}.tk-say-h{display:contents}.tk-say-h b{grid-column:1;grid-row:1}.tk-say-h span{display:none}.tk-say-x{grid-column:3;grid-row:1;margin:0 -6px 0 0}.tk-say-f{grid-column:2;grid-row:1;margin:0}.tk-say-r{grid-column:1/4}.tk-say.more .tk-say-f{grid-column:1/4;grid-row:3;margin-top:4px}.tk-say-s{font-size:19px;line-height:1.25}.tk-goal{box-sizing:border-box;max-height:calc(100% - 10px)}}',
      // 小手机（375×667、667×375）：卡片开着时先收起词卡和话题那一行，帮忙的按钮出来了 🆘 只留图标，给对话留地方
      '.tk-say-f i{font-style:normal}',
      '@media (orientation: portrait) and (max-height: 740px){.say-on .tk-words,.say-on .tk-head small,.tk-say.more .tk-say-f i{display:none}.tk-say-s{font-size:18px}.tk-box.typing .tk-words{display:none}.tk-lnk{flex-wrap:nowrap}.tk-lnk button{font-size:12px;line-height:1.25}}',
      '@media (orientation: landscape) and (max-height: 410px){.say-on .tk-head small,.tk-say.more .tk-say-f i,.tk-say.more:not(.ok) .tk-say-h b,.tk-say.ok .tk-say-f{display:none}.tk-say.more .tk-say-f{grid-column:1/3;grid-row:1;margin:0;gap:4px}.tk-say-f button{padding:4px 7px;font-size:12px}.tk-say-s{font-size:17px}.tk-say-s:has(ruby){margin-top:4px}.tk-tools{gap:4px;max-width:100%}.tk-tools button{padding-left:8px;padding-right:8px}.tk-box.typing.say-on .tk-tools button{padding-left:5px;padding-right:5px;font-size:12px}}',
    ].join('\n');
    (document.head || document.documentElement).appendChild(s);
  })();

  // ---------- 服务地址：本机打开时默认连本机 8787；手机上由家长在「设置服务」里填 ----------
  // 网址带 ?talk=wss://… 就记住这个服务地址（家长给孩子的手机设一次）
  // ?code=… 顺便记住家庭口令
  try {
    const sp = new URLSearchParams(location.search), q = sp.get('talk'), c = sp.get('code');
    if (q && /^wss?:\/\//.test(q)) LS('echo-talk-url', q);
    if (c) LS('echo-talk-code', c.slice(0, 40));
  } catch (e) {}
  // 从 trycloudflare 隧道打开（游戏和对话服务是同一个地址）：连同一个地址
  const sameHost = () => location.protocol === 'https:' && /\.(ts\.net|trycloudflare\.com)$/.test(location.hostname);
  // 云端模式（公开版，account.js 的 EchoCloud）：AI 全走 cloud/ 的服务器（API.md），它和中转服务（server/relay.js）同样的路径和消息，
  // 只是要登录：HTTP 带 Authorization，WebSocket 连上先发 {type:'auth'}；不发家庭口令、设备号。云端模式下不直连阿里云（有密钥也不用）
  const cloudOn = () => !!(window.EchoCloud && EchoCloud.on);
  const ACC = () => window.EchoAccount || null;
  // 开麦、建连和收到消息之间都可能换人，旧连接不能拿新账号认证或把它挤下线。
  function sessionCheck() {
    const a = cloudOn() && ACC(), stamp = a && a.sessionStamp && a.sessionStamp();
    return () => !stamp || a.sameSession(stamp);
  }
  // 安卓 APK 里有原生桥（EchoNative）并且存了百炼密钥：直连阿里云，不用中转服务（逻辑在 talk-core.js，和中转服务一样）
  // 新教学（teach/app.js）还没同意：声音、听出来的字、要念的句子一样都不往外发——没有服务器可连（relayUrl 是空的）
  const held = () => { try { return !!(window.EchoTeach && EchoTeach.held && EchoTeach.held()); } catch (e) { return false; } };
  // 还没同意、而且新教学能弹同意那几页（teach/start.js 的 adult）
  const adultAsk = () => { try { return held() && !!(window.EchoTeach && EchoTeach.ensureAdult && window.TeachStart); } catch (e) { return false; } };
  const direct = () => { try { return !held() && !cloudOn() && !!(window.EchoNative && window.TalkCore && EchoNative.hasKey()); } catch (e) { return false; } };
  function relayUrl() {
    if (held()) return '';
    if (cloudOn()) return EchoCloud.ws;
    if (direct()) return 'direct:';
    const own = LS('echo-talk-url');
    if (own) return own.replace(/\/+$/, '');
    if (window.ECHO_TALK_URL) return window.ECHO_TALK_URL;
    if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return 'ws://' + location.hostname + ':8787';
    // 通过 Tailscale 的 https 地址打开（tailscale serve 把 /talk 转给本机的中转服务）：连同一个地址
    if (sameHost()) return 'wss://' + location.host;
    return '';
  }
  // ---------- 这里开没开（2026-12-25，在美国上架的规矩）----------
  // 服务器说这个地方、这个年龄能用哪几样（EchoAccount.shut）：talk 聊天、steps 打勾、place 定级、tip 点评、gen 出题、asr 听写、tts 朗读、zh 翻译、report 举报。
  // '' 开着；'age' / 'ny' / 'state' 这里不开；'ask' 还没问到（没网、刚打开、老的 account.js）= 也当关着。
  // 关着的：不摆按钮，只写一句话，不弹登录，一个请求都不发。家庭版没有公开服务器，一直是 ''。先看这个，再看同意、登录、次数
  const shutWhy = n => { if (!cloudOn()) return ''; try { const A = ACC(); return A && typeof A.shut === 'function' ? String(A.shut(n) || '') : 'ask'; } catch (e) { return 'ask'; } };
  const shutTx = why => { try { const A = ACC(), s = A && typeof A.shutText === 'function' ? A.shutText(why) : ''; if (s) return String(s); } catch (e) { /* 用下面那句 */ } return tx('w.q.noai'); };
  // 服务器自己回「这里没开」（403 的 why: 'closed'，手机上记的旧了）：记下是哪一样、为什么，请 account.js 重新问一次
  const CLOSED = /"(?:why|error)"\s*:\s*"closed"/;
  let shutAt = '';
  function shutSeen(n, t) {
    const m = /"place"\s*:\s*"(age|ny|state)"/.exec(String(t || '')); shutAt = m ? m[1] : '';
    try { const A = ACC(); if (A && typeof A.shutSeen === 'function') A.shutSeen(n, shutAt); } catch (e) { /* 账号模块出错 */ }
  }
  // 每个 AI 请求都带上：who 是谁、sf App Store 是哪国的（EchoAccount.whoBody；在美国没被苹果确认成年的，那里回 teen）。家庭版什么都不加
  const whoB = () => {
    if (cloudOn()) try { const A = ACC(), b = A && typeof A.whoBody === 'function' ? A.whoBody() : null; if (b && b.who) return b.sf ? { who: b.who, sf: b.sf } : { who: b.who }; } catch (e) { /* 用下面的 */ }
    const w = whoNow(); return w ? { who: w } : {};
  };
  // 确认过的成年人（在哪里怎么算确认，account.js 看服务器的）。岛民记不记上次聊的事、时间用完了提不提加时，都看它；家庭版的「记得」照旧
  const grownOk = () => { try { const A = ACC(); return !!A && typeof A.adultOk === 'function' && A.adultOk() === true; } catch (e) { return false; } };
  // 家庭版 adultOk() 一直是 true，所以手机上写着孩子、青少年的还要再看一眼 whoNow()
  const memOk = () => { const w = whoNow(); return !cloudOn() && !w ? true : (cloudOn() || w === 'adult') && grownOk(); };
  const young = () => cloudOn() && !grownOk();
  // 公开版：孩子和青少年以前记下的，删掉。成年人的留着不发（出了国、换了手机，确认可能暂时没有）
  function dropMem() {
    if ((!cloudOn() && !whoNow()) || !G || !G.S) return;
    const M = state().mem, old = Object.keys(M).filter(k => !k.startsWith('adult|'));
    if (old.length) { old.forEach(k => delete M[k]); G.save(); }
  }
  // 「再查一次」：请 account.js 重新问服务器这里开了什么（问完它发 echo-open，这一页自己重画）
  function askAgain() { try { const A = ACC(), f = A && (A.shutAgain || A.refresh); if (f) f.call(A); } catch (e) { /* 账号模块出错 */ } }
  LS('echo-dev', null);   // 以前每次聊天带的设备号：没有用处，不发了，存着的也删掉

  // ---------- 别的语言的课：网页版的中转服务会用哪些语言聊（GET /health 的 talkLangs，tools/course/TALK.md §3、§4）----------
  // 老的中转服务没有这个字段 = 只会英语。问到的结果按服务地址记在 localStorage['echo-talk-langs']（下次打开不用等就知道，
  // 不然学习锁先按「这门语言聊不了」算，今天就免了）；每次打开游戏、换了服务地址、重新连上网都再问一次，变了就重画首页。
  // 英语课不问；云端模式（看账号的 talkLangs）、APK 直连（这一轮不做）也不问
  // 第二轮：同一次 /health 里还有 questLangs（委托）、tipLangs（发音点评），一起记着（q、t）；老的记录、老的中转服务没有 = 都不会
  const TLK = { key: 'echo-talk-langs', u: '', l: null, q: null, t: null, busy: null, busyU: '' };
  // k：'' 聊天 / 'q' 委托 / 't' 发音点评
  function relayLangs(k) {
    const u = relayHttp(); if (!u) return [];
    if (TLK.u !== u) {
      TLK.u = u; TLK.l = TLK.q = TLK.t = null;
      try {
        const j = JSON.parse(LS(TLK.key) || 'null');
        if (j && j.u === u && Array.isArray(j.l)) { TLK.l = j.l.map(String); TLK.q = Array.isArray(j.q) ? j.q.map(String) : null; TLK.t = Array.isArray(j.t) ? j.t.map(String) : null; }
      } catch (e) { /* 记的东西坏了：当没问过 */ }
    }
    return (k === 'q' ? TLK.q : k === 't' ? TLK.t : TLK.l) || [];
  }
  // list：服务器说它会的语言（数组）；不是数组（老服务器）= 只会英语。
  // more = { q 委托, t 发音点评 }：/health 问到的时候一起给（不是数组 = 不会）；不给 more（连接时服务器才说不会聊）= 这两样照原来记的
  const langArr = list => (Array.isArray(list) ? list : []).map(String).filter(x => /^[a-z]{2,3}$/.test(x)).slice(0, 12);
  function relayLangsSet(u, list, more) {
    const now = () => [relayLangs(), relayLangs('q'), relayLangs('t')].map(a => a.join(',')).join('|'), before = now();
    const l = langArr(list), q = more ? langArr(more.q) : TLK.u === u ? TLK.q || [] : [], t = more ? langArr(more.t) : TLK.u === u ? TLK.t || [] : [];
    TLK.u = u; TLK.l = l; TLK.q = q; TLK.t = t;
    // 记下来的样子：没有委托、没有点评的（老服务器）和第一轮一字不差（{ u, l }）
    LS(TLK.key, JSON.stringify(Object.assign({ u, l }, q.length ? { q } : null, t.length ? { t } : null)));
    if (now() === before) return;
    try { if (G && G.renderHome && !$('#home').hidden && $('#modal').hidden) G.renderHome(); } catch (e) { /* 还没启动 */ }
  }
  function relayAsk() {
    const u = relayHttp();
    if (!u || !CL() || cloudOn() || direct()) return Promise.resolve();
    if (TLK.busy && TLK.busyU === u) return TLK.busy;
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 8000);
    TLK.busyU = u;
    TLK.busy = fetch(u + '/health', { signal: ctl.signal }).then(r => (r.ok ? r.json() : null)).then(j => { if (j && typeof j === 'object') relayLangsSet(u, j.talkLangs, { q: j.questLangs, t: j.tipLangs }); })
      .catch(() => { /* 连不上：上次问到的先留着 */ }).then(() => { clearTimeout(tm); TLK.busy = null; });
    return TLK.busy;
  }
  window.addEventListener('online', () => { relayAsk(); });

  // ---------- AI 出错的原因（给口语打分、首页红条用：EchoTalk.lastErr()） ----------
  // offline 没网 / auth 密钥不对 / quota 额度用完或欠费 / busy 太频繁 / code 家庭口令不对 / network 其他连不上
  // （家长 2026-10-07，评估第 3 条：口语打分按这个分成「没网」和「密钥 / 额度」两类，首页红条、周报都用）
  // 先认额度：额度用完时阿里云有时回 403（Arrearage / AllocationQuota），不能当成密钥不对
  let LASTERR = null;
  function errWhy(t) {
    t = String(t || '');
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'offline';
    // 云端模式：服务器的错误码（API.md §2）。auth → signin 要（重新）登录、consent 要家长同意、quota 今天的免费额度用完了
    if (cloudOn()) {
      if (CLOSED.test(t)) return 'shut';
      if (/"need"\s*:\s*"who"/.test(t)) return 'who';
      const m = /"error"\s*:\s*"(auth|quota|consent|rate|provider|unavailable)"/.exec(t);
      if (m) return { auth: 'signin', quota: 'quota', consent: 'consent', rate: 'busy', provider: 'busy', unavailable: 'busy' }[m[1]];   // unavailable = 服务器答了、只是它那边没准备好（比如没配好密钥）：不是孩子没网，别说「没网」
      // 等服务器等到超时（我们自己掐掉的请求）：手机是连着网的（上面查过），多半是服务器去连 AI 那一段慢——
      // 2026-11-20 老板的 iPhone：整段识别等了 20 秒，界面写的是「没网」，其实网是好的。算「AI 有点忙」
      if (/abort|timed? ?out/i.test(t)) return 'busy';
    }
    if (/"error"\s*:\s*"code"|家庭口令/.test(t)) return 'code';
    if (/Arrearage|AllocationQuota|quota|Insufficient|FreeTierOnly|exceeded your|overdue|欠费|额度/i.test(t)) return 'quota';
    if (/InvalidApiKey|Unauthorized|invalid.{0,3}api.{0,3}key|AccessDenied|HTTP 40[13]\b|"code"\s*:\s*"?40[13]|no key|密钥/i.test(t)) return 'auth';
    if (/Throttl|rate.?limit|HTTP 429|Too Many Requests|"error"\s*:\s*"busy"/i.test(t)) return 'busy';
    // 原生（OkHttp）/ 浏览器报的「连不上网」：找不到服务器地址、网络不可达、断网（服务器拒绝连接不算：那是中转服务没开，还是 network）
    if (/Unable to resolve host|UnknownHost|No address associated|ERR_NAME_NOT_RESOLVED|ERR_INTERNET_DISCONNECTED|Network is unreachable|ENETUNREACH|ENOTFOUND|EAI_AGAIN/i.test(t)) return 'offline';
    return 'network';
  }
  function noteAi(where, text) {
    const why = errWhy(text); if (why === 'shut') return why;   // 这里没开：不是出错，不记、不挂红条
    LASTERR = { why, where, at: Date.now() }; return why;
  }
  // 给孩子看的出错说明：只说一句他听得懂的话。服务器 / 原生报的原文（HTTP 401、Unable to resolve host……）只给家长看（灰色小字 + 出错记录）
  // 时间用完了：18 岁以下、没确认成年的只说别的都能接着玩，不叫他明天再来（tk.err.daily.min）
  // 每种原因一句（字表 tk.err.*）。时间用完了也用字表里的那句（中转服务发来的是中文，和这句一字不差）
  const ERR_WHY = ['offline', 'auth', 'quota', 'busy', 'code', 'network', 'quest'];
  // 云端模式多两种（signin、consent），quota 说的是「今天的免费 AI 用完了」，不是「请告诉家长」（account.js 的 ac. 字表）
  // 'who'：手机上是孩子、账号写的是 13 岁以上（服务器 403 的 need: 'who'）
  const errTxt = why => (why === 'shut' ? shutTx(shutAt || shutWhy('talk') || 'ask') : why === 'who' ? tx('au.mix.kid.p') : why === 'signin' || why === 'consent' ? tx('ac.err.' + why) : why === 'quota' && cloudOn() ? tx('ac.err.quota') : ERR_WHY.includes(why) ? tx('tk.err.' + why) : '');
  const kidErr = why => (why === 'daily' || why === 'limit' ? tx(young() ? 'tk.err.daily.min' : 'tk.err.daily') : errTxt(why) || errTxt('network'));
  // 原文记进出错记录（家长设置「🔧 出错记录」），'direct:'（APK 直连）这种内部地址不写
  function errRaw(raw) {
    raw = String(raw || '').replace(/\s*[（(]?direct:[）)]?/g, '').trim();
    if (raw && window.EchoErr) EchoErr.log('ai', tx('tk.err.log', { raw }), 'talk');
    return raw;
  }

  // 头像：people.js 的 portrait 要造型对象，名单里写的是造型名
  const face = n => EchoPeople.portrait(n.lookObj || EchoPeople.LOOKS[n.look] || (CL() && !n.look && lookPick(n)) || EchoPeople.LOOKS.clerk);

  // ---------- 按人分流（who.js，2026-12-23）----------
  // whoNow 告诉服务器的那个字（'child' / 'teen' / 'adult'；家庭版、没有 who.js 的是 ''：请求和以前一字不差）；
  // g13 13 岁以上才有（'teen' / 'adult'），孩子、家庭版是 ''，走的都是原来那几行。门一律问 EchoWho.canTalkTo(人, 哪个门)
  const whoNow = () => { const W = window.EchoWho; return W && W.pub() ? W.aud() : ''; };
  const g13 = () => { const a = whoNow(); return a === 'teen' || a === 'adult' ? a : ''; };
  // 要不要给家长留标记：13 岁以上不留（伤害他的可能就是家里人）；以前孩子的标记不显示也不删，换回来还在
  const canMark = () => !window.EchoWho || EchoWho.can('concernMark');
  // 名单里有没有这个人：13 岁以上没有课本里的人，也没有「妈妈」；别的课的角色从课程包来，没有写 for，照 kid 算
  const inList = n => !g13() || (n.id !== 'mom' && (!n.book || !!CL()) && EchoWho.ok(n.for || (n.kid ? 'young' : 'all')) && EchoWho.canTalkTo(n, 'list'));
  // 聊天记录、岛民记住的事，每条记着是哪一档的人说的（记录的 w；记住的事的键前面加「adult|」）。没写的是孩子的（也是以前的）。只给同一档的人看
  const mineLog = () => { const l = state().log, W = window.EchoWho; return W && W.pub() ? l.filter(r => (r.w || '') === g13()) : l; };
  const memK = (mk, w) => (w ? w + '|' + mk : mk);
  // 小孩的课、小孩来聊：成年人「用一用」换成同一座岛的大人（一座岛一个，方案 §7.6）
  const GROWN = ['rosa', 'pen', 'green', 'bell', 'ivy', 'pip', 'bun', 'rose', 'ranger', 'kim', 'mei', 'skier', 'tang'];

  // ---------- 存档里的聊天数据 S.talk ----------
  // log 最近的记录、done 每个岛民最好几星、days 今天拿过金币的（岛民:日期）、mem 岛民记得的事、n 和每个岛民聊过几次（轮换目标）、seen 今天算过的句子
  function state() {
    const S = G.S;
    if (!S.talk || typeof S.talk !== 'object') S.talk = { log: [], done: {}, days: {} };
    const T = S.talk;
    if (!Array.isArray(T.log)) T.log = [];
    for (const k of ['done', 'days', 'mem', 'n']) if (!T[k] || typeof T[k] !== 'object') T[k] = {};
    return T;
  }
  const memKey = npc => npc.id === 'dyn' ? 'p-' + npc.name : npc.id;
  // 按能力走（做过能力检测、课程选了「按能力」）时岛民按第几级说话（game.js 的 chatLevel；没有 = null，一切照旧）；uiNow 界面语言
  const chatLv = () => { try { const v = G && G.chatLevel ? G.chatLevel() : null; return typeof v === 'number' ? v : null; } catch (e) { return null; } };
  const uiNow = () => { try { return (G && G.uiLang && G.uiLang()) || 'zh'; } catch (e) { return 'zh'; } };

  // ---------- 别的语言的课里聊天用的小工具（tools/course/TALK.md §4；英语课一个都不走，走的还是原来那一行）----------
  const langName = () => tx('pk.name.' + CL());   // 在学的语言叫什么（packs.js 的字表，按界面语言）
  // 一句算不算「开口说的这门语言的句子」、这段聊天用语音说了几句、最后判完成没有：别的课多给 talk-core 一个语言（规则在 TALK.md §2 的表里）
  const isLineOf = (text, lv) => { const l = CL(), c = Core(); return l ? c.isLine(text, lv, l) : c.isLine(text, lv); };
  const voiceCnt = (turns, lv) => { const l = CL(), c = Core(); return l ? c.voiceLines(turns, lv, l) : c.voiceLines(turns, lv); };
  const judgeOf = (g, turns, raw, live, lv, w) => { const l = CL(), c = Core(); return w ? c.judge(g, turns, raw, live, lv, l, w) : l ? c.judge(g, turns, raw, live, lv, l) : c.judge(g, turns, raw, live, lv); };
  // 要学的那句话（示范句、词卡、照着剧本说出来的开场白）：日语、中文标读音（game.js 的 rubyLine：课程里写过读音的词才标）；
  // 英语课、西语就是转义。岛民现场说的话不标
  const rbl = t => (CL() && G.rubyLine ? G.rubyLine(t) : G.esc(t));
  // 「例：……」里的示范句带读音（hx 会把参数转义，读音是 HTML：先放一个记号再换）
  const egHTML = t => (CL() ? hx('tk.eg', { s: '\u0001' }).split('\u0001').join(rbl(t)) : hx('tk.eg', { s: t }));
  // （课程角色的小步骤是 [中文说明, 这门语言的示范句, { en: 英文说明 }]：talk-core 的 goalOf 给出来 zh / en（示范句）/ task（英文说明），stepTxt 照旧用）
  // 词卡下面的意思：中文界面给中文，别的界面给英文那份（课程角色的 wordsEn）；地图上的人没有，查课程里这个词的意思
  function wordMean(npc, k) {
    const zh = (npc.wordsZh || [])[k], en = (npc.wordsEn || [])[k], v = zhUi() ? zh : en;
    if (v) return v;
    try { return (G.meanText && G.meanText(npc.words[k])) || ''; } catch (e) { return ''; }
  }
  // 课程角色没有写造型：按性别、是不是孩子，从现成的造型里按 id 固定挑一个（同一个人每次一样）
  const LOOK_POOL = { kf: ['kidF', 'studentF', 'girl'], km: ['kid', 'student', 'boy'], f: ['weather', 'nurse', 'granny', 'mom'], m: ['teacher', 'ranger', 'fisher', 'scientist'] };
  function lookPick(n) {
    const pool = LOOK_POOL[(n.kid ? 'k' : '') + (n.gender === 'm' ? 'm' : 'f')];
    let h = 0; for (const ch of String(n.id || n.name || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return EchoPeople.LOOKS[pool[h % pool.length]] || null;
  }
  // 点岛民的话看意思：中文界面翻成中文，英语界面翻成英文（英语课的英语界面照旧没有：就是在学这门语言）；
  // 界面语言就是在学的语言（中文界面学中文）也没有
  const canZh = () => !shutWhy('zh') && (CL() ? CL() !== uiNow() : zhUi());
  // 别的课的评语里「更好的说法」这一句进不进每日复习：西语、中文都进；语言模块有 readable 这条规矩的（现在只有日语，lang-ja.js）问它——
  // 这句话里的汉字，课程的读音表（game.js 的 lexNow）加上它自带的词表都读得出来才进；认不全的只在评语里显示（复习是按读音打分的）。
  // 是哪门语言的规矩写在语言模块里，这里不写
  function tipToRev(text) {
    const L = CL() && G ? G.lang : null;
    if (!L || typeof L.readable !== 'function') return true;
    try { return !!L.readable(String(text || ''), G.lexNow ? G.lexNow() : null); } catch (e) { return false; }
  }

  function countLog(k, n) { if (!G) return; const L = G.dayLog(); L[k] = (L[k] || 0) + (n || 1); G.save(); }
  // AI 用量记进今天的日志（周报估算花费）：实时聊天 aiChatIn / aiChatOut（其中音频 aiChatAudioIn / aiChatAudioOut）；
  // 文字模型（评价、打勾、翻译、点评）aiTextIn / aiTextOut —— 只有 APK 直连时数得到，网页版的花在中转服务那边
  function addUse(m) {
    if (!G || !G.S) return; const L = G.dayLog();
    L.aiChatIn = (L.aiChatIn || 0) + (m.in | 0); L.aiChatOut = (L.aiChatOut || 0) + (m.out | 0);
    L.aiChatAudioIn = (L.aiChatAudioIn || 0) + (m.ain | 0); L.aiChatAudioOut = (L.aiChatAudioOut || 0) + (m.aout | 0);
  }
  function textUse(j) {
    try { const u = j && j.usage; if (!u || !G || !G.S) return; const L = G.dayLog(); L.aiTextIn = (L.aiTextIn || 0) + (u.prompt_tokens | 0); L.aiTextOut = (L.aiTextOut || 0) + (u.completion_tokens | 0); } catch (e) {}
  }

  // 今天的聊天情况（game.js 的学习锁用）：
  // voiceLines 今天用语音说的英语句子数（≥3 个英文词、不含中文，同一句只算一次；打字不算）
  // goals 今天完成的聊天小目标数；typedLines 今天打字发的句数；concern 今天有几段聊天被打上「需要家长看看」的标记
  // need 要说满几句（6）；done = goals > 0 或 voiceLines ≥ need
  function today() {
    if (!G || !G.S) return { voiceLines: 0, goals: 0, typedLines: 0, concern: 0, need: NEED, done: false };
    const L = G.dayLog(), T = state(), d = G.dayStr();
    const goals = Math.max(L.chatGoals || 0, Object.keys(T.days).filter(k => k.endsWith(':' + d)).length);
    const voiceLines = L.voiceLines || 0;
    return { voiceLines, goals, typedLines: L.typedLines || 0, concern: L.concern || 0, need: NEED, done: goals > 0 || voiceLines >= NEED };
  }
  // 家长还没看过的、有安全标记的聊天有几段（周报提示一行用）
  function concerns() { if (!G || !G.S || !canMark()) return 0; return state().log.filter(r => r.concern && !r.seen).length + legWorry('worries', 0); }
  // 小岛上和神兽说话时说到的（legend.js）：只记了哪天，没有原话
  const legWorry = (k, no) => { const L = window.EchoLegend; try { return L && L[k] ? L[k]() : no; } catch (e) { return no; } };
  const progText = t => t.voiceLines >= NEED ? tx('tk.prog.done', { n: t.voiceLines }) : tx('tk.prog', { a: t.voiceLines, b: NEED });
  function progress() {
    const el = $('#tk-cnt'); if (!el) return;
    const t = today(); el.textContent = progText(t); el.classList.toggle('ok', t.voiceLines >= NEED);
  }

  // ---------- 首页的「和岛民聊天」 ----------
  // 公开版：隐私政策、安全说明的链接（setup.js 那个看文书的框）；AI 那一行后面再写一句不一定适合未成年人
  const docLinks = () => (cloudOn() ? '<p class="tk-docs"><button class="link" data-act="suDoc" data-doc="privacy">' + hx('tk.foot.priv') + '</button><button class="link" data-act="talk_safety">' + hx('tk.foot.safe') + '</button></p>' : '');
  const aiLine = () => '<p class="tk-ai-line">' + hx('tk.ai.line') + (cloudOn() ? ' · ' + hx('tk.ai.note') : '') + '</p>';
  // 这里没开聊天：一句话，没有名单、没有登录、没有会员；以前的聊天记录还看得到。看不出在哪个州、还没问到的，可以再查一次
  const shutHome = why => '<section class="tk-home" data-shut="' + G.esc(why) + '"><div class="tk-intro"><b>' + hx('tk.intro.h') + '</b><p>' + G.esc(shutTx(why)) + '</p>' +
    (why === 'state' || why === 'ask' ? '<div class="tk-btns"><button class="btn small" data-act="talk_recheck">' + hx('tk.shut.again') + '</button></div>' : '') + '</div>' +
    (mineLog().length ? '<div class="tk-foot"><button class="btn ghost" data-act="talk_log">' + hx('tk.foot.log') + '</button></div>' : '') + docLinks() + '</section>';
  function homeHTML() {
    const shut = shutWhy('talk'); if (shut) return shutHome(shut);
    if (langOff()) return '<section class="tk-home"><div class="tk-intro"><b>' + hx('tk.lang.h') + '</b><p>' + hx('tk.lang.p') + '</p></div></section>';
    const esc = G.esc, T = state(), url = relayUrl(), core = Core(), t = today(), nc = concerns(), cl = CL(), g = g13();
    const card = (n, now) => {
      const best = T.done[n.id], gl = core.goalOf(n, core.goalIndex ? core.goalIndex(n, T.n[n.id] || 0, chatLv()) : T.n[n.id] || 0);
      // 角色的中文名、话题和音色的中文是内容：英语界面只留英文名、英文话题，没有音色那一截
      const nz = gloss({ zh: n.zh }), tz = gloss({ zh: n.topicZh }), vz = gloss({ zh: n.voiceZh });
      // 别的课：单元号按界面语言写（game.js 的 unitNo）；话题只写界面语言那一份（英文的话题不是要学的内容）
      const un = n.unit && !g ? (cl && G.unitNo ? esc(G.unitNo(n.unit)) : 'Unit ' + n.unit) : '';
      return '<button class="tk-card' + (now ? ' now' : '') + '" data-act="talk_open" data-npc="' + n.id + '">' +
        '<img src="' + face(n) + '" alt="">' +
        '<span class="tk-t"><b>' + (n.unit && !g ? '<em>' + un + (now ? hx('tk.card.now') : '') + '</em> ' : '') + (nz != null && !(cl && nz === n.name) ? esc(nz) + ' <small>' + esc(n.name) + '</small>' : esc(n.name)) + '</b>' +
        (cl ? '<span>' + esc(lbl({ zh: n.topicZh, en: n.topic })) + '</span>' : '<span>' + (tz != null ? esc(tz) + ' · ' : '') + '<i>' + esc(n.topic) + '</i></span>') +
        '<small>' + [vz != null ? '🔊 ' + esc(vz) : '', best ? '★'.repeat(best) : '', gl.lv ? hx('tk.card.next', { lv: gl.lv }) : ''].filter(Boolean).join(' · ') + '</small></span><span class="tk-go">🎙️</span></button>';
    };
    // 课本单元的聊天角色放前面，正在学的单元排第一个；后面是岛上的人
    // 只列正在学的这一册（别的册在闯关页每个单元上点「聊这个单元」）
    const cu = G.curUnit ? G.curUnit() : null, units = cu && !g ? NPCS.list.filter(n => n.book === cu.book) : [], isle = NPCS.list.filter(n => (g || !n.unit) && inList(n));   // 13 岁以上：没有课本那一组，别的课的大人都排在「岛上的人」里
    const order = units.filter(n => n.unit === cu.n).concat(units.filter(n => n.unit !== cu.n));
    // 别的课只有单元角色（没有「岛上的人」那一栏）；课程不止一册时也只列正在学的这一册
    const cards = (units.length ? '<h3 class="tk-h">' + (cu.bshort ? hx('tk.h.book', { b: cu.bshort }) : hx('tk.h.book').replace(/\s*·?\s*\{b\}/, '')) + '</h3>' + order.map(n => card(n, n.unit === cu.n)).join('') + (cl && !isle.length ? '' : '<h3 class="tk-h">' + hx('tk.h.isle') + '</h3>') : g && isle.length ? '<h3 class="tk-h">' + hx('tk.h.isle') + '</h3>' : '') +
      isle.map(n => card(n, false)).join('');
    const acc = cloudOn() && ACC() ? ACC().strip() : '';   // 云端模式：登录送几分钟 / 今天还剩几分钟 + 会员（account.js）
    return '<section class="tk-home">' + acc +
      '<div class="tk-intro"><b>' + hx('tk.intro.h') + '</b><p>' + hx('tk.intro.p') + '</p>' +
      '<p class="tk-prog' + (t.done ? ' ok' : '') + '">' + esc(progText(t)) + (t.done ? hx('tk.prog.ok') : hx('tk.prog.need', { n: NEED })) + '</p>' +
      aiLine() + '</div>' +
      (url ? '' : '<div class="tk-warn">' + hx('tk.warn') + '</div>') +
      '<div class="tk-list">' + (g && window.EchoScenes && EchoScenes.entry ? EchoScenes.entry() : '') + topicCard() + cards + '</div>' +
      '<div class="tk-foot"><button class="btn ghost" data-act="talk_log">' + hx('tk.foot.log') + '</button>' + (acc ? '<button class="btn ghost" data-act="ac_account">' + hx('ac.s.account') + '</button>' : '<button class="btn ghost" data-act="talk_cfg">' + hx('tk.foot.cfg') + '</button>') + '</div>' +
      '<div class="tk-foot"><button class="btn ghost small" data-act="talk_privacy">' + hx('g.set.saf.info') + '</button>' + (canMark() ? '<button class="btn ghost small" data-act="talk_concerns">' + hx('tk.concern.btn') + (nc ? '<span class="tk-badge">' + nc + '</span>' : '') + '</button>' : '') + '</div>' + docLinks() +
      '</section>';
  }

  // ---------- 录到的声音换成 16kHz ----------
  // 2026-12-17：iPhone 的声音通道是 48kHz。以前换成 16kHz 是「每 3 个样本拿 1 个」，8kHz 以上的声音（s、sh、th、f 这些擦音，
  // 正是最容易听错的）会折回来叠在说话的频段上，识别听到的是带沙沙声的。现在先滤掉 7.6kHz 以上的（加窗 sinc，48kHz 时 81 个系数）再按比例取样。
  // 声音是一段一段来的：st 里留着上一段末尾的样本（tail）和取到哪儿了（pos），接缝处不断。本来就是 16kHz 的原样过。
  // 口语题（本机 / 云端 / 整段识别）和岛民聊天都用这一个
  const LPF = {};
  function lpf(rate) {
    if (LPF[rate]) return LPF[rate];
    const n = Math.ceil(3.3 * rate / 2000) | 1, m = (n - 1) / 2, fc = 7600 / rate, h = new Float32Array(n);
    let s = 0;
    for (let i = 0; i < n; i++) {
      const x = i - m;
      h[i] = (x ? Math.sin(2 * Math.PI * fc * x) / (Math.PI * x) : 2 * fc) * (0.54 - 0.46 * Math.cos(2 * Math.PI * i / (n - 1)));
      s += h[i];
    }
    for (let i = 0; i < n; i++) h[i] /= s;
    return (LPF[rate] = h);
  }
  function to16(f, rate, st) {
    if (rate === 16000) return f;
    const h = rate > 16000 ? lpf(rate) : [1], n = h.length, k = rate / 16000;
    const x = new Float32Array(n + f.length);   // x[n + i] 是这一段的第 i 个样本，前面是上一段的末尾
    if (st.tail) x.set(st.tail);
    x.set(f, n);
    const at = i => { let v = 0; for (let j = 0, e = n + i; j < n; j++) v += h[j] * x[e - j]; return v; };
    const out = new Float32Array(Math.max(0, Math.ceil((f.length - st.pos) / k) + 1));
    let c = 0, p = st.pos;
    for (; ; p += k) {
      const i = Math.floor(p), fr = p - i, two = fr > 1e-6;
      if (i + (two ? 1 : 0) >= f.length) break;   // 差的那个样本在下一段里
      out[c++] = two ? at(i) * (1 - fr) + at(i + 1) * fr : at(i);
    }
    st.pos = p - f.length; st.tail = x.slice(x.length - n);
    return out.subarray(0, c);
  }
  // 浮点 → 16kHz 16 位 PCM
  function pcm16(f, rate, st) {
    const x = to16(f, rate, st), out = new Int16Array(x.length);
    for (let i = 0; i < x.length; i++) { const v = Math.max(-1, Math.min(1, x[i])); out[i] = v < 0 ? v * 0x8000 : v * 0x7fff; }
    return out;
  }
  function u8b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
  const pcmB64 = (f, rate, st) => { const x = pcm16(f, rate, st); return u8b64(new Uint8Array(x.buffer, x.byteOffset, x.byteLength)); };
  const glue = (list, len) => { const f = new Float32Array(len); let p = 0; list.forEach(c => { f.set(c, p); p += c.length; }); return f; };

  // ---------- 麦克风：16kHz 单声道 16 位 PCM ----------
  // 收声音的小程序：攒够约 32 毫秒（16kHz 是 512 个样本）再交给网页一次。以前每 128 个样本（8 毫秒）就交一次，
  // 麦克风开着（包括用完预热着的 15 秒）网页每秒要收 125 次（2026-12 性能）；识别、量响度都按样本数和时长算，块大一点不影响
  const WORKLET = 'class P extends AudioWorkletProcessor{constructor(){super();this.N=Math.max(128,Math.round(sampleRate*0.032/128)*128);this.b=new Float32Array(this.N);this.n=0}' +
    'process(i){const c=i[0]&&i[0][0];if(!c)return true;if(this.n+c.length>this.N)this.out();this.b.set(c,this.n);this.n+=c.length;if(this.n>=this.N)this.out();return true}' +
    'out(){if(this.n)this.port.postMessage(this.b.slice(0,this.n));this.n=0}}registerProcessor("tk-cap",P);';
  const workletUrl = () => workletUrl.u || (workletUrl.u = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' })));
  // got：这次按住收到了多少样本（一个都没有 = 麦克风死了，见 up）；st：换 16kHz 用的状态
  const MIC = { ctx: null, stream: null, node: null, on: false, buf: [], len: 0, rate: 16000, got: 0, st: { pos: 0 }, bad: false };   // bad：重开没开成
  async function micOpen() {
    if (MIC.ctx) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return false;
    try {
      MIC.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      let ctx;
      try { ctx = new AudioContext({ sampleRate: 16000 }); } catch (e) { ctx = new AudioContext(); }
      MIC.ctx = ctx; MIC.rate = ctx.sampleRate;
      await ctx.audioWorklet.addModule(workletUrl());
      const src = ctx.createMediaStreamSource(MIC.stream);
      const node = new AudioWorkletNode(ctx, 'tk-cap');
      // MIC.rec：这一次按住说的话另存一份（最多 30 秒），最后的听写结果一直不来时拿它整段再认一遍（settleHeard）
      node.port.onmessage = e => { if (MIC.on) { MIC.got += e.data.length; MIC.buf.push(e.data); MIC.len += e.data.length; if (MIC.rec && MIC.recLen < MIC.rate * 30) { MIC.rec.push(e.data); MIC.recLen += e.data.length; } if (MIC.len >= MIC.rate / 10) flushMic(); } };
      src.connect(node);   // 不接到扬声器，免得回声
      MIC.bad = false; MIC.node = node; MIC.src = src;   // src 也留着引用（见 LM.src）
      return true;
    } catch (e) { micClose(); throw e; }   // 打开到一半失败：别留下半个麦克风（不然界面以为能说话）
  }
  function micClose() {
    try { MIC.stream && MIC.stream.getTracks().forEach(t => t.stop()); } catch (e) {}
    try { MIC.ctx && MIC.ctx.close(); } catch (e) {}
    Object.assign(MIC, { ctx: null, stream: null, src: null, node: null, on: false, buf: [], len: 0 });
  }
  function flushMic() {
    if (!MIC.len) return;
    const all = glue(MIC.buf, MIC.len);
    MIC.buf = []; MIC.len = 0;
    wsSend({ type: 'audio', data: pcmB64(all, MIC.rate, MIC.st) });
  }

  // ---------- 播放岛民的声音：24kHz PCM 分块排队播；上一句的声音留在内存里，「再听一遍」用 ----------
  const OUT = { ctx: null, next: 0, srcs: [], cur: [], last: null, el: null, url: '', hold: null, notice: null };
  // mute：只留着给「再听一遍」，不放出来（照着说：岛民还没说完就点了 🔊，别两个声音一起响）
  function playChunk(b64, mute) {
    if (OUT.hold) { OUT.hold.push(b64); return; }   // 开头的 AI 提示还在准备：岛民的声音先排着
    if (!OUT.ctx) OUT.ctx = new (window.AudioContext || window.webkitAudioContext)();
    const ctx = OUT.ctx;
    const bin = atob(b64), n = bin.length >> 1;
    if (!n) return;
    const buf = ctx.createBuffer(1, n, 24000), ch = buf.getChannelData(0);
    for (let i = 0; i < n; i++) { let v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8); if (v >= 0x8000) v -= 0x10000; ch[i] = v / 0x8000; }
    OUT.cur.push(new Float32Array(ch));
    if (mute) return;
    const src = ctx.createBufferSource(); src.buffer = buf; src.connect(ctx.destination);
    const t = Math.max(ctx.currentTime + 0.04, OUT.next);
    src.start(t); OUT.next = t + buf.duration;
    OUT.srcs.push(src); src.onended = () => { OUT.srcs = OUT.srcs.filter(x => x !== src); if (G.addSec) G.addSec('earS', Math.min(buf.duration, ctx.currentTime - t)); talking(); };   // 中途停了也会到这儿：只算放出来的
    talking();
  }
  function stopPlayback() {
    OUT.srcs.forEach(s => { try { s.stop(); } catch (e) {} }); OUT.srcs = []; OUT.next = 0;
    if (OUT.notice) { try { OUT.notice.stop(); } catch (e) {} OUT.notice = null; }
    if (OUT.hold) { const q = OUT.hold; OUT.hold = null; q.length = 0; }
    talking();
  }

  // ---------- AI 标识（《人工智能生成合成内容标识办法》，2025-09-01 起）----------
  // 聊天页顶上一直写着「AI 生成」；另外每一段聊天（生活情景也是）开头都写一句「我是 AI 做的电脑角色，不是真人」。
  // 2026-12-25：美国几个州的规矩是每一段都要说，同一天第二段也说（以前一天只写一次）。只写字、不用语音念，也不写是哪家的模型。
  // 写过几次记在今天的学习记录里（dayLog().aiNotice）
  const aiLabel = () => tx('g.sr.aimark');   // 「AI 生成」（game.js 的字表，和口语点评的 AI 标记同一句）
  function aiNotice() {
    bubble('sys', tx('tk.ai.bubble', { s: tx('tk.ai.spoken') }));
    countLog('aiNotice');
  }
  const npcSpeaking = () => OUT.srcs.length > 0 || !!(OUT.el && !OUT.el.paused);
  // 岛民说完一句：这一句的声音留着（再听一遍）
  function keepLast() { if (OUT.cur.length) OUT.last = OUT.cur; OUT.cur = []; }
  function stopReplay() { if (OUT.el) { try { OUT.el.pause(); } catch (e) {} OUT.el = null; } talking(); }
  // 24kHz 单声道浮点 → WAV（不重新采样）
  function wav24(chunks) {
    const n = chunks.reduce((a, c) => a + c.length, 0), b = new DataView(new ArrayBuffer(44 + n * 2));
    const str = (p, t) => { for (let i = 0; i < t.length; i++) b.setUint8(p + i, t.charCodeAt(i)); };
    str(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
    b.setUint32(24, 24000, true); b.setUint32(28, 48000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); str(36, 'data'); b.setUint32(40, n * 2, true);
    let o = 44; chunks.forEach(c => { for (let i = 0; i < c.length; i++, o += 2) { const v = Math.max(-1, Math.min(1, c[i])); b.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); } });
    return new Blob([b.buffer], { type: 'audio/wav' });
  }
  // 再听一遍（slow：0.8 倍速，音调不变）
  function replay(slow) {
    const c = C;
    if (!c || c.holding || !OUT.last || !OUT.last.length) return;
    stopPlayback(); stopReplay(); if (c.say && G.stopSay) G.stopSay();
    try { if (OUT.url) URL.revokeObjectURL(OUT.url); } catch (e) {}
    OUT.url = URL.createObjectURL(wav24(OUT.last));
    const a = new Audio(OUT.url);
    a.preservesPitch = true; a.playbackRate = slow ? 0.8 : 1;
    a.onplay = a.onended = () => talking(); a.onpause = () => { if (G.addSec) G.addSec('earS', a.currentTime / a.playbackRate); talking(); };   // 放完、停掉都先 pause，不会再接着放
    OUT.el = a;
    const p = a.play(); if (p && p.catch) p.catch(() => {});
    countLog(slow ? 'chatSlow' : 'chatReplay');
  }

  // ---------- 一段对话 ----------
  // 正在聊的这一段：{ npc, base 人设（地图上的人是临时人设）, mk 记忆的键, goal 这次的目标, ws, bubble 岛民正在说的气泡, live 正在按着说的气泡,
  //   ticks 实时打过勾的步骤, holding, ready 连上了, ending 老师在看, done 评价出来了, rec 存好的记录, t0, turns, pend, ... }
  let C = null;
  let LAST = null;  // 上一次聊天的对象（「再聊一次」用）
  const wsSend = m => { if (C && C.ws && C.ws.readyState === 1 && C.current()) C.ws.send(JSON.stringify(m)); };

  function talking() {
    const f = $('#tk-face'); if (f) f.classList.toggle('speaking', npcSpeaking());
  }
  function bubble(who, text) {
    const box = $('#tk-log'); if (!box) return null;
    const d = document.createElement('div');
    d.className = 'tk-b ' + who; d.textContent = text;
    box.appendChild(d); stick();
    return d;
  }
  // 最新的话留在看得见的地方（上面的气泡填进一长段字变高了，也要跟着滚到底）
  function stick() { const box = $('#tk-log'); if (box) box.scrollTop = box.scrollHeight; }
  // 孩子说的话的气泡：按住话筒就出现，边说边出字，松开后换成整段识别结果。按服务器给的编号对上气泡
  function youBubble(c, item, take) {
    let b = item && c.pend.find(x => x._item === item);
    if (!b && take) { b = take(); if (b && item) b._item = item; }
    return b || null;
  }
  const firstFree = c => () => c.pend.find(x => !x._item && !x._lost) || null;
  function dropPend(c, b) { c.pend = c.pend.filter(x => x !== b); }
  // 别的课：这一行换了字可能多占一行（语言名长），对话那一栏跟着变矮——最新的一句留在看得见的地方
  function status(t) { const s = $('#tk-status'); if (s) s.textContent = t; if (CL()) stick(); }
  const readyText = () => tx(MIC.ctx ? 'tk.ready.mic' : 'tk.ready.type');

  // 大地图上随便一个人：把名字、身份、所在的岛、他说过的话交给中转服务，由服务器拼出人设（安全规则服务器自己加）
  // top：聊天界面顶上那一行（已经按界面语言拼好）；目标、步骤用 talk-core 的 personNpc（和服务器拼的一样）
  // 上完课去用一用、今天的话题（2026-12-21）也走这里：d.use 这节课的几句、d.topic 今天的话题（给 AI 看的一小句英文）、
  // d.top 顶上那一行（拼好的）、d.kind 'use' / 'topic'（成绩单、今天的话题奖励认它）
  function openPerson(d) {
    if (g13() === 'adult' && EchoWho.isKid(d)) return;   // 哪个门漏了都不行：成年人不和小孩角色聊
    // 还没同意：先弹同意那几页（和 open() 里的一样），同意了再从这里接着开——这样 use 不会因为同意以前问不了服务器就丢了
    if (d.use && adultAsk()) { EchoTeach.ensureAdult('chat', () => { if (!held()) openPerson(d); }); return; }
    // 网页版的中转服务第一次：先问它认不认 use（最多等 2.5 秒），问完再开
    if (d.use && !d.asked && !direct() && !cloudOn() && useAt() && USE.ok == null) { const d2 = Object.assign({}, d, { asked: 1 }); useAsk().then(() => openPerson(d2)); return; }
    // 别的课：告诉服务器这个人说哪门语言（连接参数 p 里的 lang，talk-core 的 personNpc 照它拼人设）
    if (CL()) d = Object.assign({}, d, { lang: CL() });
    // use：服务器认得才带上（useOk）；不认得的照平常的人设聊（这节课的话和词照样在 words 里），不然界面上的步骤和服务器打勾的对不上
    if (d.use && !useOk()) { d = Object.assign({}, d); delete d.use; }
    const npc = {
      id: 'dyn', name: d.name, zh: d.zh || d.name, lookObj: d.lookObj, voiceZh: '',
      top: d.top || tx('tk.top.free', { isle: lbl({ zh: d.islandZh || '', en: d.island || '' }) }), topic: 'Free chat',
      words: (d.words || []).slice(0, 6), desc: d, kind: d.kind || '',
    };
    return open(npc);
  }
  // ---------- 让人多用 AI（2026-12-21，任务单 B1、B2）----------
  // 服务器认不认「上完课去用一用」那几句（连接参数 p 的 use、/steps 的 u）：APK 直连在本机拼（认）；云端看账号信息 / GET /v1/health 的 talkUse；
  // 网页版的中转服务问它的 /health（问到以前当不认，照平常的人设聊），问到的按地址记在 localStorage['echo-talk-use']
  const USE = { key: 'echo-talk-use', u: '', ok: null, ask: null };
  function useOk() {
    if (direct()) return true;
    if (cloudOn()) { try { const A = ACC(); return !!(A && typeof A.talkUse === 'function' && A.talkUse()); } catch (e) { return false; } }
    if (!useAt()) return false;
    if (USE.ok == null) useAsk();
    return USE.ok === true;
  }
  // 中转服务的地址（同意以前是空的：什么都不问）；换了地址重新看记下的
  function useAt() {
    const u = relayHttp(); if (!u) return '';
    if (USE.u !== u) { USE.u = u; USE.ok = null; USE.ask = null; try { const j = JSON.parse(LS(USE.key) || 'null'); if (j && j.u === u) USE.ok = j.ok === true; } catch (e) { /* 记的坏了：再问 */ } }
    return u;
  }
  // 问一次 GET /health（最多等 2.5 秒）；这次打开 App 只问一次，没问到的下次打开再问
  function useAsk() {
    const u = useAt(); if (!u) return Promise.resolve(false);
    if (!USE.ask) {
      USE.ask = Promise.race([
        fetch(u + '/health').then(r => (r.ok ? r.json() : null)).then(j => { if (j && typeof j === 'object' && USE.u === u) { USE.ok = j.talkUse === true; LS(USE.key, JSON.stringify({ u, ok: USE.ok })); } }).catch(() => { /* 连不上：当不认 */ }),
        new Promise(r => setTimeout(r, 2500)),
      ]).then(() => USE.ok === true);
    }
    return USE.ask;
  }
  // 首页摆不摆「去和 X 说说」「今天的话题」：这门语言能聊，而且开通了 AI 聊天（或者还没同意：点了先弹同意那几页，open() 管）
  const canTry = () => { try { return !shutWhy('talk') && !langOff() && (adultAsk() || !!relayUrl()); } catch (e) { return false; } };
  const hashS = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

  // 新教学里最近上的那一节（课文、记忆现取）：{ l 这一节, day 哪天上的（第几天）, today 是不是今天, ids 那天学的回声（只上了半节就是那半节） }
  function lastLesson() {
    const ET = window.EchoTeach; if (!ET || !ET.on) return null;
    const C0 = ET.course, K0 = ET.know; if (!C0 || !K0 || !Array.isArray(C0.lessons)) return null;
    let done = {}, d = 0;
    try { done = (K0.data() || {}).done || {}; d = K0.day(); } catch (e) { return null; }
    let best = null;
    C0.lessons.forEach(l => {
      const e = done[l.id]; if (!e || (e.s && e.b == null)) return;   // 跳过的（s）不算上过
      const day = Math.max(e.a == null ? -1 : e.a, e.b == null ? -1 : e.b);
      if (day >= 0 && (!best || day >= best.day)) best = { l, e, day };
    });
    if (!best) return null;
    const { l, e, day } = best, items = l.items || [];
    // 那天学的是哪一半（plan.js 的 done：a 上半节哪天上完、b 整节哪天上完）：整节那天上完、上半节更早 = 下半节；只有上半节在那天 = 上半节；别的 = 整节
    const ids = e.b === day && e.a != null && e.a < day ? items.slice(3) : e.b !== day ? items.slice(0, 3) : items.slice();
    return { l, day, today: day === d, ids };
  }
  // 一个回声能说出口的那句：没有空格的原样；只有 {NAME} 的填上他的名字；别的用它的例句
  function sampleOf(C0, id) {
    const e = C0.get(id); if (!e || !e.t) return '';
    if (!/\{/.test(e.t)) return e.t;
    const own = (window.EchoTeach && EchoTeach.own) || {};
    if (own.name && !/\{(?!NAME\})/.test(e.t)) return e.t.replace(/\{NAME\}/g, String(own.name));
    const ex = e.ex && C0.get(e.ex);
    return ex && ex.t && !/\{/.test(ex.t) ? ex.t : '';
  }
  const firstSay = (C0, id) => { const tk = id && C0.get(id), n = tk && tk.nodes && (tk.nodes[tk.start] || tk.nodes[Object.keys(tk.nodes)[0]]), s = n && n.say && n.say[0]; return s && s.t && !/\{/.test(s.t) ? s.t : ''; };
  // 课里的一个岛民 → openPerson 要的那几样：名字用课程包里这门语言的写法，身份（is）是给 AI 看的英文
  function teachPerson(C0, who) {
    let ci = null; for (const u of C0.units || []) if (u.cast && u.cast[who]) { ci = u.cast[who]; break; }
    ci = ci || {};
    const L = window.EchoPeople && EchoPeople.LOOKS;
    // zh：中文界面上的叫法（「Rosa 奶奶」，聊天顶上写「Rosa 奶奶 · Ms Rosa」、记录里也这么写）；别的界面语言只写英文名，和别的岛民一样
    const ui = uiNow(), zh = (ui === 'zh' || ui === 'zh-Hant') && window.EchoTeach && EchoTeach.name ? EchoTeach.name(who) : '';
    return { name: ci.name || who, zh: zh && zh !== ci.name ? zh : undefined, g: ci.g === 'f' ? 'f' : 'm', kid: /^(kid|boy|girl|student)/i.test(ci.look || ''), lookObj: (L && L[ci.look]) || undefined, role: ci.is || '' };
  }
  // B1 上完课去用一用：今天上完的那一节（半节也算）。没有今天上的 = null（首页不摆）。
  // use：要用上的句子，最多 3 句，先挑不是一两个字的（太短的「Hi!」照样在词卡里）；words：那天学的回声（词卡，最多 6 张）
  function useInfo() {
    const ll = lastLesson(); if (!ll || !ll.today) return null;
    const ET = window.EchoTeach, C0 = ET.course, l = ll.l, tk = l.talk && C0.get(l.talk);
    let who = l.who || (tk && tk.who) || '';
    if (!who) return null;
    const xs = ll.ids.map(id => ({ t: sampleOf(C0, id), tiny: !!(C0.get(id) || {}).tiny })).filter(x => x.t);
    if (!xs.length) return null;
    // 那节课是和小孩上的：成年人换成同一座岛的大人（开场白也不照那个小孩的说）
    let swap = false;
    if (g13() && !EchoWho.canTalkTo(teachPerson(C0, who), 'use')) { who = GROWN[l.z] || 'rosa'; swap = true; }
    return { swap, lesson: l.id, who, name: ET.name ? ET.name(who) : who, use: xs.filter(x => !x.tiny).concat(xs.filter(x => x.tiny)).slice(0, 3).map(x => x.t), words: xs.map(x => x.t).slice(0, 6) };
  }
  // 开聊：人设照地图上的人那一套（openPerson），目标换成「用上这几句」（talk-core 的 personNpc 收 use）；没同意、没登录的 open() 先弹那几页
  function openUse() {
    const u = useInfo(); if (!u) return;
    const C0 = EchoTeach.course, first = u.swap ? '' : firstSay(C0, (C0.lesson(u.lesson) || {}).talk);
    return openPerson(Object.assign(teachPerson(C0, u.who), { lines: first ? [first] : [], words: u.words, use: u.use, kind: 'use', top: tx('tk.top.use') }));
  }

  // B2 今天的话题：按日期定，同一天不变（这一天第一次算出来就记在 S.talk.topic，篮子、伙伴后来变了也不换）。
  // 从这几样里按日期挑一个：最近上的那一节（新教学）、篮子里的一样东西、伙伴（队伍第一只）；一样都没有就聊「岛上的一天」。
  // 和谁聊：那一节的岛民；别的话题从那一节所在的岛的人里按日期挑（没有新教学的老首页用 FOLK 里的三个）
  const TOPIC = { coins: 15, lines: 2 };   // 这一天第一次聊完给的金币（固定）、要用语音说满几句（或者完成目标）
  const FOLK = [
    { name: 'Ms Rosa', g: 'f', look: 'granny', role: 'an old neighbour who is out early and late' },
    { name: 'Mr Costa', g: 'm', look: 'grandpa', role: 'an old man who greets every boat' },
    { name: 'Sam', g: 'm', kid: true, look: 'kid', role: 'a boy who lives near the beach' },
  ];
  // 13 岁以上（2026-12-23）：先从 who-texts.js 的 20 个里按日期挑——写给他这个年龄的、说得出来的（after 那一节学过或者跳过了）、
  // 最近 12 个里没聊过的；一个都没有才照下面那几样。小孩不来聊
  function topicOpen(d) {
    const X = window.EchoWhoTexts, ET = window.EchoTeach, T0 = state().topic, past = T0 && Array.isArray(T0.past) ? T0.past : [];
    let done = {}; try { done = (ET && ET.on && ET.know && (ET.know.data() || {}).done) || {}; } catch (e) { done = {}; }
    const fit = ((X && X.topics) || []).filter(t => EchoWho.ok(t.for) && done[t.after]), nw = fit.filter(t => !past.includes(t.id)), xs = nw.length ? nw : fit;
    if (!xs.length) return { past };
    const t = xs[hashS(d + '|open') % xs.length];
    return { k: 'open', id: t.id, past: past.filter(x => x !== t.id).concat(t.id).slice(-12) };
  }
  function topicPick(d) {
    const S = G.S, F = window.EchoFinds, c = [], ll = lastLesson();
    if (ll) c.push({ k: 'lesson', les: ll.l.id });
    const has = (S.world && S.world.finds && S.world.finds.has) || {};
    const bag = Object.keys(has).filter(k => has[k] > 0 && F && F.WORDS && F.WORDS[k]).sort();
    if (bag.length) c.push({ k: 'bag', id: bag[hashS(d + '|bag') % bag.length] });
    const t0 = S.mon && S.mon.team && S.mon.team[0], m = t0 && ((S.mon && S.mon.box) || []).find(b => b && b.uid === t0);
    if (m) c.push({ k: 'mon', uid: m.uid });
    if (!c.length) c.push({ k: 'isle' });
    let o = c[hashS(d) % c.length]; const g = g13(), ET = window.EchoTeach, C0 = ET && ET.on ? ET.course : null;
    if (g) { const t = topicOpen(d); o = Object.assign(t.k ? {} : ll ? { k: 'lesson', les: ll.l.id } : o, t, { w: g }); }
    const okT = k => !g || EchoWho.canTalkTo(teachPerson(C0, k), 'topic');
    if (C0 && Array.isArray(C0.lessons) && C0.lessons.length) {
      const l = C0.lesson((ll && ll.l.id) || C0.lessons[0].id), u = l && (C0.units || []).find(x => x.z === l.z);
      if (o.k === 'lesson' && l) { const tk = l.talk && C0.get(l.talk); o.who = l.who || (tk && tk.who) || ''; if (o.who && !okT(o.who)) o.who = ''; }
      if (!o.who && u && u.cast) { const ks = Object.keys(u.cast).sort().filter(okT); if (ks.length) o.who = ks[hashS(d + '|who') % ks.length]; }
    }
    if (!o.who) { const F0 = FOLK.map((f, i) => i).filter(i => !g || EchoWho.canTalkTo(FOLK[i], 'topic')); o.folk = F0[hashS(d + '|folk') % F0.length]; }
    return o;
  }
  // 课是不是全跳过了（试说两段都过了，teach/start.js 的 claimAllDone；以前上过的几节也会记上 s）
  function skippedCourse() {
    const ET = window.EchoTeach, C0 = ET && ET.on ? ET.course : null; let done = {}; try { done = (ET.know.data() || {}).done || {}; } catch (e) { return false; }
    return !!(C0 && Array.isArray(C0.lessons) && C0.lessons.length && C0.lessons.every(l => done[l.id] && done[l.id].s));
  }
  // 今天的话题现在的样子：{ k, label 卡片上那一句（界面语言）, ai 给 AI 看的一小句英文, words 词卡, name 和谁聊（界面上的写法）, person, face, coins, lines, paid }
  function topicToday() {
    if (!G || !G.S) return null;
    const T = state(), d = G.dayStr();
    // 同一天换了人（13 岁上下）也重新挑一个；今天的金币领过了还是领过了
    // 早上挑到「说说刚学的」，当天又把课全跳过了（首页换成「先找人聊聊」，话题上了大按钮）：重新挑一条短的
    if (!T.topic || T.topic.d !== d || (T.topic.w || '') !== g13() || (T.topic.k === 'lesson' && T.topic.w && skippedCourse() && topicOpen(d).k)) { const paid = T.topic && T.topic.d === d && T.topic.paid; T.topic = Object.assign({ d }, topicPick(d), paid ? { paid } : null); G.save(); }
    const o = T.topic, S = G.S, F = window.EchoFinds, cl = CL() || 'en', ET = window.EchoTeach, C0 = ET && ET.on ? ET.course : null;
    const lesTexts = id => { const l = C0 && id && C0.lesson(id); return l ? (l.items || []).map(x => sampleOf(C0, x)).filter(Boolean) : []; };
    const ll = lastLesson(), extra = lesTexts(ll && ll.l.id);
    let label = '', ai = '', words = [];
    const op = o.k === 'open' && window.EchoWhoTexts ? (EchoWhoTexts.topics || []).find(x => x.id === o.id) : null;
    if (op) {
      label = tx('topic.' + op.id); ai = op.ai;
      words = lesTexts(op.after).slice(0, 4).concat(extra).filter((w, i, a) => a.indexOf(w) === i);
    } else if (o.k === 'lesson' && C0 && C0.lesson(o.les)) {
      const ts = lesTexts(o.les), can = ET.mean && ET.mean.can ? String(ET.mean.can(o.les) || '').trim() : '';
      label = tx(o.w ? 'tp.new' : 'tk.tp.lesson', { t: can || ts[0] || '' });
      ai = 'what the learner practised lately, like "' + ts.slice(0, 2).join('" and "') + '"';
      words = ts;
    } else if (o.k === 'bag' && F && F.WORDS && F.WORDS[o.id]) {
      const w = F.word(o.id, cl), mean = F.meanOf(o.id, cl, uiNow());
      label = tx('tk.tp.bag', { t: F.emoji(o.id) + ' ' + (mean || (w && w.t) || o.id) });
      ai = 'the ' + F.WORDS[o.id][0] + ' the learner found on the island (it is in their basket now)';
      words = w && w.t ? [w.t].concat(extra) : extra;
    } else if (o.k === 'mon' && ((S.mon && S.mon.box) || []).some(b => b && b.uid === o.uid)) {
      const m = S.mon.box.find(b => b && b.uid === o.uid), sp = window.DEX && DEX.byId ? DEX.byId[m.sp] : null;
      const nm = window.MonsterGame && MonsterGame.nm ? MonsterGame.nm(m) : (m.nick || (sp && sp.en) || m.sp);
      label = tx('tk.tp.mon', { t: nm });
      ai = 'the learner\'s monster partner' + (sp ? ', ' + (m.nick || sp.en) + ' (a ' + sp.en + ')' : '');
      words = extra;
    } else {
      label = tx('tk.tp.isle');
      ai = 'what the learner did on the island today';
      words = extra;
    }
    let person, name;
    if (o.who && C0) { person = teachPerson(C0, o.who); name = ET.name ? ET.name(o.who) : person.name; }
    else { const f = FOLK[(o.folk | 0) % FOLK.length], L = window.EchoPeople && EchoPeople.LOOKS; person = { name: f.name, g: f.g, kid: !!f.kid, lookObj: (L && L[f.look]) || undefined, role: f.role }; name = f.name; }
    return { k: o.k, label, ai, words: words.slice(0, 6), name, person, face: face({ lookObj: person.lookObj }), coins: TOPIC.coins, lines: TOPIC.lines, paid: !!o.paid };
  }
  function openTopic() {
    const tp = topicToday(); if (!tp) return;
    return openPerson(Object.assign({}, tp.person, { words: tp.words, topic: tp.ai, kind: 'topic', top: tx('tk.top.topic', { t: tp.label }) }));
  }
  // 老首页的聊天页最上面那张卡片（新教学的首页在 teach/home.js 自己画）
  function topicCard() {
    if (!canTry()) return '';
    const tp = topicToday(); if (!tp) return '';
    return '<button class="tk-topic" data-act="talk_topic"><img src="' + tp.face + '" alt=""><span class="tk-tt"><b>' + hx('tk.tp.h') + '</b><span>' + G.esc(tp.label) + '</span><small>' +
      hx('tk.tp.who', { name: tp.name }) + ' · ' + (tp.paid ? hx('tk.tp.paid') : hx('tk.tp.pay', { n: tp.lines, c: tp.coins })) + '</small></span><span class="tk-go">🎙️</span></button>';
  }
  // 家长页（game.js 的 parentHTML）：最近几段聊天的成绩单（S.talk.log 里最新的几段，新的在前）
  function recent(n) {
    if (!G || !G.S) return [];
    return mineLog().slice(0, n || 5).map(r => ({ t: r.t, name: nameOf(npcOf(r)), voice: r.voice | 0, used: (r.used || []).slice(), nw: (r.nw || []).slice(), sec: r.sec | 0, kind: r.kind || '' }));
  }
  // 这几天第一次用上的词（家长页「这一周」）：days 是 'YYYY-MM-DD' 的数组；按第一次用上的先后排
  function wordsSince(days) {
    if (!G || !G.S) return [];
    const U = state().used || {}, set = new Set(days || []);
    return Object.keys(U).filter(k => U[k] && set.has(U[k].d)).sort((a, b) => String(U[a].d).localeCompare(String(U[b].d))).map(k => U[k].w);
  }

  // 这条委托给不给现在这个人：小孩托的七条不给成年人（world.js 摆「?」、委托本用 quests() 挑过的单子；学校运动会那条排在最后）
  const questFor = q => !!q && (!g13() || (EchoWho.ok(q.for || (q.kid ? 'young' : 'all')) && EchoWho.canTalkTo(q, 'quest')));
  function quests(list) {
    if (!g13()) return list;
    const l = list.filter(questFor), end = q => q.id === 'q3-fair';
    return g13() === 'adult' ? l.filter(q => !end(q)).concat(l.filter(end)) : l;
  }
  // 大地图上的支线委托（quests.js，world.js 调）：只把委托的 id 交给中转服务，人设、目标、小步骤由服务器按 id 从 quests.js 里读；
  // APK 直连时本机按同一份拼（talk-core 的 questNpc）。界面上的目标、步骤、词卡也读那一份。
  // onResult({ done, stars, said })：这段聊天有了结果就告诉大地图——关掉界面时说一次；评语在后台才到的，到了再说一次（以后一次为准）
  // 别的课（TALK.md 第二轮）：连接多带一个 lang（服务器按 talk-core 的 questNpc(q, lang, loc) 拼人设，开场白、示范句、词换成这门语言的）；
  // 界面上的目标说明还是 quests.js 的中文 / 英文那两份，示范句、词卡、开场白用课程包里这门语言的（questLoc），委托人的名字按这门课的名字牌写
  function openQuest(qid, look, onResult) {
    const q = window.QUESTS && Object.prototype.hasOwnProperty.call(QUESTS.byId, qid) ? QUESTS.byId[qid] : null;
    if (!q || !questFor(q)) return;
    if (G && G.lang) {
      const loc = questOk(qid) ? questLoc(qid) : null;
      if (!loc) { if (G.toast) G.toast(tx('tk.lang.h')); return; }
      const nm = G.termOf ? G.termOf('person', q.who) : q.who;
      return open({
        id: 'dyn', quest: q.id, name: nm, zh: nm, lookObj: look, voiceZh: '',
        top: tx('tk.top.quest', { q: lbl(q) }), topic: q.en, goalZh: q.goalZh,
        words: loc.words.map(w => w.t), wordsZh: loc.words.map(w => w.zh), wordsEn: loc.words.map(w => w.en), onResult,
      });
    }
    return open({
      id: 'dyn', quest: q.id, name: q.who, zh: q.who, lookObj: look, voiceZh: '',
      top: tx('tk.top.quest', { q: lbl(q) }), topic: q.en, goalZh: q.goalZh,
      words: q.words.map(w => w[0]), wordsZh: q.words.map(w => w[1]), onResult,
    });
  }
  // 别的课的委托：聊天界面要的那几样（目标、小步骤、开场白）。人设不在手机上拼——服务器按委托的 id 和语言自己拼。
  // 小步骤 [中文说明（quests.js）, 这门语言的示范句（课程包）, { en: 英语原句 }]：英语界面拿英语原句当这一步的说明（就是要说的那句话的意思）
  function questBase(q, cl) {
    const loc = q ? questLoc(q.id) : null;
    if (!loc) return null;
    // 目标说明里的名字（Ms Rosa、Hello Island……）换成这门课的写法（课程包给了名字表才换，game.js 的 questNames）
    const nm = s => { try { return G.questNames ? G.questNames(q.id, String(s || '')) : String(s || ''); } catch (e) { return String(s || ''); } };
    return {
      id: 'quest:' + q.id, quest: q.id, lang: cl, name: String(q.who || ''), goal: nm(q.goal), goalZh: nm(q.goalZh), opener: loc.opener,
      goals: [{ steps: q.steps.slice(0, 4).map((s, k) => [s[0], loc.steps[k], { en: s[1] }]) }],
      words: loc.words.map(w => w.t), wordsZh: loc.words.map(w => w.zh),
    };
  }
  // ---------- 生活情景（talk-scenes.js，13 岁以上才有；列表、卡片、办成了哪几件在 talk-scenes-ui.js）----------
  // 手机只发情景的编号和「是谁」；人设、这次的价钱和时间由服务器拿同一份 talk-scenes.js 来拼（直连的在本机拼）。
  // 服务器这次挑中的数在 ready 里回来（picks），打勾的时候原样带回去，屏幕上的示范句也照它写；他还没说出来的那个数盖着（…）
  const uiL = () => (I18N ? I18N.lang() : 'zh');
  // 情景按服务器看他是哪一档的来（选了成年、在美国还没确认的，服务器当 teen）：不然开了会被挡回来
  const askW = () => (g13() === 'adult' && whoB().who === 'teen' ? 'teen' : g13());
  // 现在能不能开：这个年龄能看、这门语言有、这种界面语言翻好了、服务器没关（/v1/me 的 scenes；还没登录先当能，点了会先请他登录）
  function sceneOk(id) {
    const SC = window.TALK_SCENES;
    if (!SC || shutWhy('talk') || !g13() || !EchoWho.can('scenes') || !SC.can(id, askW()) || !SC.langOf(CL()) || langOff() || !SC.hasUi(id, uiL())) return false;   // langOff：服务器还不会用这门语言聊天
    if (direct()) return true;
    let me = null; try { me = cloudOn() && ACC() && ACC().me ? ACC().me() : null; } catch (e) { me = null; }
    return cloudOn() && (!me || (Array.isArray(me.scenes) && me.scenes.includes(id)));
  }
  // 情景那几页（talk-scenes-ui.js）要的：按界面语言、他的名字写好的一件，加上那个人的头像；今天还能聊几秒（还没登录、不知道 = null）
  function sceneLook(id) {
    const L = window.EchoPeople && EchoPeople.LOOKS, v = sceneOk(id) ? TALK_SCENES.view(id, { ui: uiL(), lang: CL(), me: sayWho().name }) : null;
    return v && Object.assign(v, { face: face({ lookObj: (L && L[v.look]) || undefined }) });
  }
  function leftSec() {
    if (!cloudOn()) return direct() ? Math.max(0, DAILY_SEC - usage()) : null;
    const A = ACC(), l = A && A.talkLeft ? A.talkLeft() : null; return l == null ? null : l + (A.bankLeft ? A.bankLeft() : 0);
  }
  // openScene(编号, { last 上次用的那几个数, onReady(picks) 连上了, onResult(结果) 聊完了 })；不能开 → false。
  // onResult 收到 { done, stars, said, off, scene, picks, steps: [三件办成没有], turns }，先说一次、评语到了再说一次（和委托一样）
  function openScene(id, o) {
    if (!sceneOk(id)) return false;
    const SC = window.TALK_SCENES, L = window.EchoPeople && EchoPeople.LOOKS, v = SC.view(id, { ui: uiL(), lang: CL(), me: sayWho().name }); o = o || {};
    open({
      id: 'dyn', scene: id, name: v.who, zh: v.name, lookObj: (L && L[v.look]) || undefined, voiceZh: '', top: v.title, topic: v.title, goalTx: v.set,
      words: v.use.map(x => x.t), wordsM: v.use.map(x => x.m || ''), kind: 'scene', last: o.last || null, onReady: o.onReady, onResult: o.onResult,
    });
    return true;
  }
  // 给打勾、评语用的那个人（和服务器拼的一样）。还不知道这次是哪几个数：先给一个空架子，只是为了画步骤
  function sceneBase(npc, picks) {
    const b = picks ? TALK_SCENES.npc(npc.scene, { lang: CL(), picks, who: askW(), me: sayWho().name }) : null;
    return b || { id: 'scene:' + npc.scene, scene: npc.scene, name: npc.name, goal: npc.topic, goalZh: npc.topic, opener: '', goals: [{ steps: [['', ''], ['', ''], ['', '']] }] };
  }
  const sceneView = c => TALK_SCENES.view(c.npc.scene, { ui: uiL(), lang: CL(), picks: c.picks, me: sayWho().name, heard: TALK_SCENES.heard(c.npc.scene, CL(), c.picks, c.turns.filter(t => t.who === 'npc').map(t => t.text)) });
  // 三件事和示范句写进 goal.steps；聊天页开着的话，那几行跟着改（岛民把数说出来了，示范句就露出来）
  function sceneSteps(c) {
    const v = sceneView(c); if (!v) return;
    v.goals.forEach((g, k) => { c.goal.steps[k] = { zh: g.text, en: g.say.t, task: g.text, txt: g.text, m: g.say.m || '' }; });
    if (c !== C) return;
    document.querySelectorAll('#tk-steps li').forEach((li, k) => { const s = li.querySelector('small'); if (s && c.goal.steps[k]) s.innerHTML = egHTML(c.goal.steps[k].en); });
    if (c.say) sayDraw(c);
  }
  function sceneReady(c, picks) {
    if (!TALK_SCENES.okPicks(c.npc.scene, picks)) return;
    c.picks = c.npc.last = picks; c.base = sceneBase(c.npc, picks); sceneSteps(c);
    const v = sceneView(c), el = $('#tk-ov .tk-gt'); if (el && v && v.brief) el.insertAdjacentHTML('beforeend', ' <b class="tk-brief">' + G.esc(v.brief) + '</b>');
    if (typeof c.npc.onReady === 'function') try { c.npc.onReady(picks); } catch (e) { console.error(e); }
  }
  // 怎样算办成：三件里办成两件，长的那几件还要有「问出来的」那一件（talk-scenes.js 的 result）；说得太少照旧不算
  function sceneJudge(c, ev) {
    const R = TALK_SCENES.result(c.npc.scene, ev.steps); if (!R || ev.voice < 3) return;
    ev.done = R.done; ev.stars = R.all ? 3 : R.done ? 2 : 1;
  }
  function result(c) {
    const f = c.npc && c.npc.onResult; if (typeof f !== 'function') return;
    const ev = c.rec && c.rec.eval;
    try { f(Object.assign({ done: !!(c.rec && c.rec.goal), stars: ev ? ev.stars : 0, said: c.turns.some(t => t.who === 'you'), off: c.errWhy === 'quest' || c.errCode === 'scene' }, c.npc.scene ? { scene: c.npc.scene, picks: c.picks || null, steps: ev ? ev.steps : c.ticks.slice(), turns: c.turns.slice() } : null)); } catch (e) { console.error(e); }
  }
  // 现在能不能开聊（大地图上的委托先问一下）：能聊返回 ''；肯定聊不了就返回给孩子看的一句话（和聊天界面里连不上时说的一样）：
  // 没开通、手机说没网、今天的聊天时间用完了。密钥不对 / 额度用完由 game.js 的 chatKeyBad 判断，那一句用 errText('auth' / 'quota') 取
  function blocked() {
    const shut = shutWhy('talk'); if (shut) return shutTx(shut);   // 这里没开：大地图的委托也说这一句，不叫人登录
    if (langOff()) return tx('tk.lang.h');
    // 新教学里还没同意（held）：服务器地址是空的，但这不是「没开通」——open() 会先弹同意那几页（同意 → 家长密码 → 登录），弄好了接着聊
    const ask = adultAsk();
    if (!ask && !relayUrl()) return tx('w.q.noai');   // world.js 的字表：「AI 聊天还没开通，请告诉家长」
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return errTxt('offline');
    if (ask) return '';
    // 云端模式：没登录、要家长同意的不拦（open() 会弹登录 / 请家长同意那一页）；只有账号说今天的时间用完了才拦
    if (cloudOn()) { try { return ACC() && ACC().need('talk') === 'quota' ? tx('ac.err.quota') : ''; } catch (e) { return ''; } }
    try { if (G && G.S && (G.dayLog().chatDaily || (direct() && DAILY_SEC - usage() < 20))) return kidErr('daily'); } catch (e) { /* 读不到就让他试 */ }
    return '';
  }
  const b64 = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  async function open(id) {
    const shut = shutWhy('talk'); if (shut) { if (G && G.toast) G.toast(shutTx(shut)); return; }
    if (langOff()) { if (G && G.toast) G.toast(tx('tk.lang.h')); return; }
    if (id && id.scene && !sceneOk(id.scene)) { if (G && G.toast) G.toast(tx('sit.gone')); return; }   // 登录完才知道服务器没开这一件
    const npc = typeof id === 'object' ? id : NPCS.byId[id]; if (!npc || (npc !== id && !inList(npc))) return;
    if (C) { if (C.ending || C.done) close(); else return; }
    lmShut();   // 口语题预热的麦克风先关掉，聊天自己开
    // 新教学里还没同意：先弹同意那几页，同意完（不再 held）再接着开这段聊天；家长没同意就什么都不开、什么都不发
    if (adultAsk()) { EchoTeach.ensureAdult('chat', () => { if (!held()) open(id); }); return; }
    const url = relayUrl();
    if (!url) { configure(); return; }
    // 云端模式：没登录 / 年龄段没选 / 孩子还没有家长同意 / 今天的时间用完了 → 先弹那一页（account.js），弄好了再接着开这段聊天
    if (cloudOn() && ACC() && !ACC().ask('talk', () => open(id))) return;
    const esc = G.esc, core = Core(), T = state(), cl = CL();
    // 地图上的人：目标、步骤按 talk-core 的临时人设（和服务器拼的一样）；委托按 quests.js 里那一条
    // 别的课的委托：界面要的那几样自己拼（questBase：示范句、开场白是课程包里这门语言的）；课程包里没有这一条就不开
    const qb = npc.quest && cl ? questBase(QUESTS.byId[npc.quest], cl) : null;
    if (npc.quest && cl && !qb) return;
    const w = g13(), base = npc.scene ? sceneBase(npc, null) : qb || (npc.quest ? core.questNpc(QUESTS.byId[npc.quest]) : npc.desc ? core.personNpc(npc.desc) : npc), mk = npc.scene ? 'scene:' + npc.scene : memKey(npc), lvl = chatLv(), goal = core.goalOf(base, core.goalIndex ? core.goalIndex(base, T.n[mk] || 0, lvl) : T.n[mk] || 0);
    if (w && core.older) goal.opener = core.older(goal.opener);   // 13 岁以上：开场白里不叫 young、孩子（服务器拼的一样）
    if (npc.scene) sceneSteps({ npc, goal, turns: [] });
    // lvl：按能力走时岛民按第几级说话、挑哪个目标（没有 = null，照旧）
    // 别的课里地图上的人：示范句要是这门语言的——talk-core 拼出来的人不是这门语言就不显示示范句（不拿英语的例句教别的语言）
    if (cl && npc.desc && (!base || base.lang !== cl)) goal.steps.forEach(s => { s.en = ''; });
    const sayUi = !!(window.TALK_SAY && G.sayUi && G.sayUi());   // 照着说：卡片 + 「给我一句能说的」（自动化测试的浏览器里没写开关就当没有，页面和以前一样）
    // 目标：中文界面用中文的目标；别的界面语言用英文的（委托、岛民、地图上的人都有英文的 goal）。别的课里地图上的人：字表里那一句（说的是这门语言）
    // 上完课去用一用：目标那一句按界面语言写（字表）；步骤就是这节课的那几句
    const goalTx = npc.scene ? npc.goalTx : npc.desc && npc.desc.use ? tx('tk.use.goal', { name: npc.name }) : cl && npc.desc ? tx('tk.dyn.goal', { name: npc.name, lang: langName() }) : lbl({ zh: goal.goalZh || npc.goalZh || '', en: goal.goal || npc.goal || '' }), zh = npc.wordsZh || [], mem = npc.scene || !memOk() ? null : T.mem[memK(mk, w)] || null;   // 情景里说的是编出来的事：不带、也不记。公开版只有确认过的成年人才带（memOk）
    // 词卡下面的意思：英语课照旧（中文界面给中文，英语界面不给）；别的课按界面语言（wordMean）
    const wm = k => (npc.wordsM ? npc.wordsM[k] || '' : cl ? wordMean(npc, k) : gloss({ zh: zh[k] }) || '');
    // 顶上：中文名 · 英文名（英语界面只有英文名）、话题（地图上的人 / 委托是拼好的 top）
    const nz = npc.zh === npc.name ? null : gloss({ zh: npc.zh }), top = npc.top != null ? npc.top : lbl({ zh: npc.topicZh, en: npc.topic });
    const ov = document.createElement('div');
    ov.id = 'tk-ov'; ov.className = 'tk-ov';
    ov.innerHTML = '<div class="tk-box">' +
      '<div class="tk-head"><img id="tk-face" src="' + face(npc) + '" alt=""><div><b>' + (nz == null ? esc(npc.name) : esc(nz) + ' · ' + esc(npc.name)) + '</b><small>' + esc(top) + '</small>' +
      '<span class="tk-ai" id="tk-ai" title="' + hx('tk.ai.title') + '">' + esc(aiLabel()) + '</span><span class="tk-cnt" id="tk-cnt"></span>' +
      (cloudOn() ? '<span class="tk-min" id="tk-min" hidden></span>' : '') + '</div>' +
      '<button class="tk-x" data-act="talk_end" aria-label="' + hx('tk.end') + '">' + hx('tk.end') + '</button></div>' +
      '<div class="tk-goal"><div class="tk-gt">🎯 ' + (goal.lv ? '<em class="tk-lv">' + esc(goal.lv) + '</em> ' : '') + esc(goalTx) + '</div>' +
      (goal.steps.length ? '<ol class="tk-steps" id="tk-steps">' + goal.steps.map((s, k) => '<li data-act="talk_step" data-i="' + k + '"><i>☐</i><span>' + esc(stepTxt(s, k)) + '</span>' + (s.en ? '<small hidden>' + egHTML(s.en) + '</small>' : '') + '</li>').join('') + '</ol>' : '') +
      '<div class="tk-words">' + npc.words.map((w, k) => '<button type="button" class="tk-w" data-act="talk_word" data-i="' + k + '">' + rbl(w) + (wm(k) ? '<small>' + esc(wm(k)) + '</small>' : '') + '</button>').join('') + '</div></div>' +
      '<div class="tk-log" id="tk-log"></div>' +
      '<div class="tk-status" id="tk-status">' + hx('tk.st.conn') + '</div>' +
      (sayUi ? '<div class="tk-say" id="tk-say" hidden></div>' : '') +
      '<div class="tk-ctl"><div class="tk-tools"><button type="button" id="tk-help" data-act="talk_help" disabled>' + hx('tk.help') + '</button><button type="button" id="tk-re" data-act="talk_replay" disabled>' + hx('tk.replay') + '</button><button type="button" id="tk-slow" data-act="talk_replay" data-slow="1" disabled>' + hx('tk.slow') + '</button>' +
        // 🆘 求助的话（tools/course/WORDS.md §8）：点开是一张表，点一句先听、再自己说出来（不替他发出去）；按钮的事在 game.js（sosList）
        (G && G.helpOn && G.helpOn() ? '<button type="button" id="tk-sos" data-act="sosList" aria-label="' + hx('tk.sos') + '">🆘</button>' : '') + '</div>' +
      '<button class="tk-mic" id="tk-mic" disabled>' + hx('tk.mic') + '</button>' +
      (sayUi ? '<div class="tk-lnk"><button type="button" class="tk-say-on" id="tk-say-on" data-act="talk_say_on" hidden>' + hx('tk.say.on') + '</button>' : '') +
      '<button type="button" class="tk-typeopen" id="tk-typeopen" data-act="talk_typeopen" hidden>' + hx('tk.typeopen') + '</button>' + (sayUi ? '</div>' : '') +
      '<form class="tk-type" id="tk-type" hidden><input id="tk-in" maxlength="200" autocomplete="off" placeholder="' + hx('tk.type.ph') + '"><button class="btn">' + hx('tk.send') + '</button></form>' +
      '<small class="tk-typenote" id="tk-typenote" hidden>' + hx('tk.typenote') + '</small></div></div>';
    document.body.appendChild(ov);
    LAST = npc;
    // ui：这段聊天的界面语言（发给 AI：评语、打勾按它；「更好的说法」的解释是不是中文）
    C = { npc, base, mk, goal, level: lvl, ui: uiNow(), ws: null, bubble: null, holding: false, ready: false, ending: false, done: false, t0: Date.now(), turns: [], pend: [], live: null, ticks: goal.steps.map(() => false) };
    if (w) C.w = w;        // 13 岁以上：这段聊天是哪一档的人聊的（评语、记录、记住的事照它）
    if (cl) C.lang = cl;   // 别的课：这段聊天说的是哪门语言
    if (window.EchoMusic) EchoMusic.hold(true);   // 聊天时麦克风一直开着：背景音乐静音
    const c = C;
    if (sayUi) sayInit(c);
    c.current = sessionCheck();
    progress();
    OUT.last = null; OUT.cur = [];
    aiNotice();   // AI 标识：每一段聊天开头都写一句「我是 AI 做的电脑角色，不是真人」

    // 麦克风：先要权限；要不到就只能打字（打字框直接打开）
    let micOk = false;
    try { micOk = await micOpen(); } catch (e) { micOk = false; c.micErr = (e && e.name) || 'mic'; LASTERR = { why: 'mic', name: c.micErr, where: 'chat', at: Date.now() }; }
    if (c !== C) { if (!C) micClose(); return; }   // 等麦克风的时候聊天已经关了：别让它一直开着
    if (!c.current()) { close(); return; }
    if (micOk) $('#tk-typeopen').hidden = false;
    else {
      typeOpen(false); status(tx('tk.st.nomic'));
      // 安卓原生桥有「打开本应用的设置」时，给一个去打开麦克风权限的按钮
      try {
        if (window.EchoNative && typeof EchoNative.openAppSettings === 'function') {
          const n = $('#tk-typenote'); if (n) n.insertAdjacentHTML('afterend', '<button type="button" class="tk-typeopen" data-act="talk_micfix">' + hx('tk.micfix') + '</button>');
        }
      } catch (e) {}
    }

    const q = new URLSearchParams({ npc: npc.id, name: (G.S.player && G.S.player.name) || '', g: String(goal.i) });
    // 别的课里地图上的人：p 里多一个 lang（这个人说哪门语言；课程的单元角色只发 id，语言由服务器按 id 查）
    // 上完课去用一用（use）、今天的话题（topic）：有才带（talk-core 的 personNpc 照它们拼目标和人设；老服务器不认 topic 也没关系）
    if (npc.desc) { const d = npc.desc; q.set('p', b64(JSON.stringify(Object.assign({ name: d.name, g: d.g, kid: !!d.kid, role: d.role, island: d.island, place: d.place, lines: d.lines, words: d.words }, d.lang ? { lang: d.lang } : null, d.use ? { use: d.use } : null, d.topic ? { topic: d.topic } : null)))); }
    if (npc.quest) q.set('quest', npc.quest);   // 委托：只发 id
    // 是谁（child / teen / adult）、App Store 是哪国的：只有公开版发。服务器拿它和账号上的年龄比，按小的那个算；这个地方不给这个年龄用就回「没开」
    { const b = whoB(); Object.keys(b).forEach(k => q.set(k, b[k])); }
    // 情景：只发编号和学哪门（上次用的那几个数也带上，服务器这次挑别的）；这次的数在 ready 里回来
    if (npc.scene) { q.set('scene', npc.scene); if (cl) q.set('lang', cl); if (npc.last) q.set('last', b64(JSON.stringify(npc.last))); }
    if (npc.quest && cl) q.set('lang', cl);     // 别的课的委托：再告诉服务器是哪门语言（TALK.md 第二轮：quest=<id>&lang=<语言>）
    // 能力级别和界面语言：中转服务只认 0–5 和认得的语言代码，那一段「怎么说话」在服务器上拼。
    // 界面不是中文时不管有没有级别都发 ui（别把他说成中国学生、评语按界面语言写）；中文界面、按课本走的照旧不发
    if (lvl != null) q.set('lv', String(lvl));
    if (lvl != null || c.ui !== 'zh') q.set('ui', c.ui);
    if (mem) q.set('m', b64(JSON.stringify({ facts: mem.facts || [], better: mem.better || '' })));
    const code = LS('echo-talk-code'); if (code && !cloudOn()) q.set('code', code);
    let ws;
    if (url === 'direct:') ws = directSocket(npc, (G.S.player && G.S.player.name) || '', goal.i, mem, lvl, c.ui, w);
    else try { ws = new WebSocket(url + '/talk?' + q); } catch (e) { status(tx('tk.st.badurl', { url })); return; }
    // 云端模式：连上先发 {type:'auth', token}（令牌不进网址、日志）；空闲时每 30 秒 ping 一次（API.md §1、§8）
    const stale = () => { if (c.current()) return false; ws.close(); if (c === C) close(); return true; };
    if (cloudOn() && url !== 'direct:') {
      ws.addEventListener('open', () => { if (stale()) return; try { ws.send(JSON.stringify({ type: 'auth', token: ACC() ? ACC().token() : '' })); } catch (e) { /* 断了 */ } });
      c.pingT = setInterval(() => { if (!stale() && ws.readyState === 1) try { ws.send('{"type":"ping"}'); } catch (e) { /* 断了 */ } }, 30000);
    }
    c.ws = ws;
    ws.onmessage = e => {
      if (stale()) return;
      let m; try { m = JSON.parse(e.data); } catch (er) { return; }
      // 聊天界面关了以后，只收老师的评价（在后台存好）
      if (c !== C && !(m.type === 'eval' && c.ending && !c.done)) return;
      if (m.type === 'ready') {
        c.ready = true;
        if (npc.scene) sceneReady(c, m.picks);
        // 今天聊天连上过（学习锁据此判断「Wi-Fi 连着但上不了网」：连上过就不算没网）
        { const L = G.dayLog(); if (!L.chatConn) { L.chatConn = 1; G.save(); } }
        if (LASTERR && LASTERR.where === 'chat') LASTERR = null;   // 这次连上了：以前「聊天连不上」的原因（密钥 / 额度 / 没网）作废，委托和学习锁不再拿它说事
        status(micOk ? readyText() : tx('tk.ready.type'));
        const mic = $('#tk-mic'); if (mic && micOk) mic.disabled = false;
        const h = $('#tk-help'); if (h) h.disabled = false;
        if (cloudOn() && typeof m.leftSec === 'number') { c.cl = { left: m.leftSec, at: Date.now() }; minTick(c); c.minT = setInterval(() => minTick(c), 1000); }
      } else if (m.type === 'quota' && m.warn) {   // 云端模式：这段聊天还剩 warnSec（60）秒（why：daily 今天的额度 / session 一段最长的时间）
        c.cloudWhy = m.why === 'session' ? 'session' : 'daily';
        const msg = tx(m.why === 'session' ? 'ac.t.warn.s' : 'ac.t.warn', { n: m.leftSec | 0 });
        G.toast(msg); if (!c.ending) status(msg);
        const el = $('#tk-min'); if (el) el.classList.add('low');
      } else if (m.type === 'usage') addUse(m);
      else if (m.type === 'help') helpCard(c, m);             // 说到想伤害自己这类话：弹求助卡，聊天还在后面
      else if (m.type === 'help_end') { halt(c); helpCard(c, m, true); }   // 同一段里又说到一次：弹卡，这段聊天停在这里
      else if (m.type === 'audio') { if (c.ending) return; npcStart(c); playChunk(m.data, c.hush || !!$('#tk-hc')); }   // 点了结束：岛民没说完的半句不再放
      else if (m.type === 'npc') {
        npcStart(c);
        if (!c.bubble) c.bubble = bubble('npc', '');
        if (c.bubble) { c.bubble.textContent += m.delta; stick(); }
      } else if (m.type === 'npc_done') {
        c.responding = false; if (m.text) c.turns.push({ who: 'npc', text: m.text });
        if (npc.scene && m.text) sceneSteps(c);   // 他说出来的那个数，示范句里不再盖着
        // 别的课：这句就是照着剧本说的开场白（一字不差）才标读音；岛民现场说的话不标
        if (c.lang && c.bubble && m.text && m.text.replace(/\s+/g, '') === String(c.goal.opener || '').replace(/\s+/g, '')) { const h = rbl(c.goal.opener); if (h.includes('<ruby>')) c.bubble.innerHTML = h; }
        // 说完的话可以点一下看中文（只有中文界面：英语界面就是在学这门语言，不翻译）；别的课点一下看意思（canZh）
        if (c.bubble && m.text) { c.bubble._text = m.text; if (canZh()) { c.bubble.dataset.act = 'talk_zh'; c.bubble.classList.add('tap'); c.bubble.title = tx('tk.zh.tap'); } }
        // 云端模式（公开版）：每句 AI 的话后面一个小「⚑」举报（两家商店都要求 AI 生成的内容能举报）
        if (cloudOn() && !shutWhy('report') && c.bubble && m.text) c.bubble.insertAdjacentHTML('beforeend', '<button type="button" class="tk-rep" data-act="talk_report" data-k="' + (c.turns.length - 1) + '" title="' + hx('ac.t.report') + '" aria-label="' + hx('ac.t.report') + '">⚑</button>');
        c.bubble = null;
        if (c.say && m.text) sayAsked(c, m.text);
        keepLast();
        if (OUT.last) ['#tk-re', '#tk-slow'].forEach(s => { const b = $(s); if (b) b.disabled = false; });
        // 一个字都没听到的气泡（没出声 / 杂音）：等 5 秒，字还没来就删掉（正在按着说的那个不删）
        // （出过声的不删：是实时听写自己没给结果，不是他没说——整段再认一遍，lostHeard）
        const empty = c.pend.filter(b => !b._has && !b._lost && b !== c.live);
        if (empty.length) setTimeout(() => empty.forEach(b => { if (!b._has && b !== c.live) lostHeard(c, b); }), 5000);
        // 边说边出的字有了，可最后的结果一直没来：岛民答完再等 3 秒还没来，就自己定下来（settleHeard）
        const half = c.pend.filter(b => b._has && b !== c.live && b.classList.contains('wait'));
        if (half.length) setTimeout(() => half.forEach(b => settleHeard(c, b)), 3000);
        if (!c.ending) status(readyText());
      }
      else if (m.type === 'you_item') {   // 松开话筒那一段的编号：给还没编号的最早那个气泡
        youBubble(c, m.item, firstFree(c));
      }
      else if (m.type === 'you_live') {   // 边说边出字
        const b = youBubble(c, m.item, () => (c.live && !c.live._item ? c.live : firstFree(c)()));
        if (b) { b.textContent = m.text; b._has = true; stick(); }
      }
      else if (m.type === 'you') {
        if (m.item) { c.items = c.items || new Set(); if (c.items.has(m.item)) return; c.items.add(m.item); }
        m.text = snapHeard(c, m.text);   // 和这段聊天里现成的一句话只差写法 / 一个容易听混的辅音：照现成的那句显示
        // 这一段等不到结果、已经自己定下来了（settleHeard）：晚到的结果只把字改对，不再数一遍
        const sb = m.item && c.soft ? c.soft[m.item] : null;
        if (sb) {
          delete c.soft[m.item];
          if (sb.isConnected) sb.textContent = m.text;
          if (sb._turn) sb._turn.text = m.text;
          markWords(c, m.text); checkSteps(c); stick();
          return;
        }
        const p = youBubble(c, m.item, firstFree(c));
        if (p) { p.textContent = m.text; p._has = true; p._pcm = null; p.classList.remove('wait'); dropPend(c, p); stick(); } else bubble('you', m.text);
        c.turns.push({ who: 'you', text: m.text });
        { const bad = worry(c, m.text); if (!c.halt) heard(c, m.text, bad); }
      } else if (m.type === 'limit') { c.limitHit = true; status(m.zh); }
      else if (m.type === 'error' && cloudOn() && (m.why === 'closed' || m.place || m.code === 'paused')) {
        // 服务器说这个地方、这个年龄不能聊（手机上记的旧了）：一句话，不弹登录。没聊上的，那一页也写这句（showEmpty）
        // （只写 code: 'closed' 的不是这个：那是连着的 AI 断了，talk-core 的 upClosed）
        // 账号被停住了（paused）：也是一句话，用服务器给的那句
        if (m.code !== 'paused') shutSeen('talk', JSON.stringify(m));
        // 服务器那一句只有中文和英文，别的界面语言用 App 自己的（who-texts.js 的 shut.paused）
        const pz = tx('shut.paused');
        c.errWhy = c.errCode = 'shut'; c.err = m.code !== 'paused' ? errTxt('shut') : pz && pz !== 'shut.paused' ? pz : m.zh || errTxt('shut');
        status(c.err); lockBtns();
      }
      else if (m.type === 'error' && c.lang && !c.ready && (m.reason === 'unsupported_lang' || m.field === 'lang' || m.code === 'lang')) {
        // 别的课：服务器说它不会用这门语言聊（记着的是旧的）——照「还在做」说，不算连不上；记下它现在会哪些、重新问一次
        c.err = tx('tk.lang.h'); c.errCode = 'lang'; c.errWhy = 'lang';
        status('⚠️ ' + c.err);
        if (cloudOn()) { try { if (ACC()) ACC().refresh(); } catch (e) { /* 账号模块出错 */ } }
        // 委托的连接被这样拒了：只把「会用这门语言做委托」改掉（聊天照原来记的）
        else if (c.npc.quest) { relayLangsSet(relayHttp(), relayLangs(), { q: relayLangs('q').filter(x => x !== c.lang), t: relayLangs('t') }); relayAsk(); }
        else { relayLangsSet(relayHttp(), Array.isArray(m.supported) ? m.supported : relayLangs().filter(x => x !== c.lang)); relayAsk(); }
      }
      else if (m.type === 'error' && c.npc.scene && !c.ready && (m.field === 'scene' || m.code === 'scene')) {
        // 情景：服务器没开这一件（或者不给这个年龄的人）——说这一件现在开不了，不叫人找家长
        c.err = tx('sit.gone'); c.errCode = 'scene'; c.errWhy = 'busy';
        status('⚠️ ' + c.err);
        if (cloudOn()) { try { if (ACC()) ACC().refresh(); } catch (e) { /* 账号模块出错 */ } }   // 手机记着的单子旧了：重新问一次
      }
      else if (m.type === 'error' && c.npc.quest && !c.ready && (m.field === 'npc' || m.code === 'npc')) {
        // 服务器还不认得这条委托（app 比服务器新）：照「还没准备好」说，不算连不上，也不叫孩子去找家长；大地图上这次先把它收起来（result 的 off）
        c.err = tx('tk.err.quest'); c.errCode = 'quest'; c.errWhy = 'quest';
        status('📋 ' + c.err);
      }
      else if (m.type === 'error') {
        c.err = m.zh; c.errCode = m.code;
        if (c.ready && (m.code === 'upstream' || m.code === 'closed')) c.upErr = true;   // 连上以后服务器出错 / 断开
        c.errWhy = noteErr(c, m);
        if (c.errWhy !== 'daily') errRaw(m.zh);
        status('⚠️ ' + kidErr(c.errWhy)); if (m.code === 'code') setTimeout(configure, 600);
        if (cloudOn()) cloudErr(c, m);
      }
      else if (m.type === 'eval') { clearTimeout(c.evalTimer); finishWith(c, m.eval, m.sec, m.left, 'eval'); }
    };
    ws.onerror = () => {
      if (c !== C || c.ending || c.ready || c.errCode === 'lang' || c.errCode === 'quest' || c.errCode === 'scene' || c.errCode === 'shut') return;
      // 直连（APK）的原因在 LASTERR 里（原生回的 HTTP 401 / 找不到服务器……）；中转服务没开时只知道「连不上」
      const le = LASTERR && Date.now() - LASTERR.at < 3000 ? LASTERR.why : '', why = noteErr(c, { code: 'net', zh: '', why: le });
      if (!le) errRaw(/^direct:/.test(url) ? '' : tx('tk.err.conn', { url }));
      c.errWhy = c.errWhy || why;
      status('⚠️ ' + kidErr(why));
    };
    ws.onclose = () => {
      if (c !== C || c.ending || c.done) return;
      const mic = $('#tk-mic'); if (mic) mic.disabled = true;
      // 聊到一半断了（可能是自己这边网断了，不算服务器出错）：说过的话照样存、照样算
      if (c.ready) { c.lost = true; if (c.turns.some(t => t.who === 'you')) end('lost'); }
    };

    // 按住说话（鼠标、触屏都行；电脑上也可以按住空格）
    const mic = $('#tk-mic');
    const down = e => {
      if (mic.disabled || c.holding || c.ending || $('#tk-hc')) return;
      if (c.tail) c.tail();   // 上一句松手后的那 0.2 秒还没到：先交掉
      e.preventDefault(); c.holding = true;
      // 是哪一个指针按下的（鼠标 / 手指；空格键是 null）：只有它「离开 / 取消」才算松手，再把它抓住（setPointerCapture）。
      // 不然按下去按钮往下沉 4px（.tk-mic.on），停在按钮上边沿的鼠标就不在按钮上了，浏览器发一个 pointerleave，一按就算松手（「按住久一点再说哦」）
      c.pid = e.pointerId != null ? e.pointerId : null;
      if (c.pid != null) { try { mic.setPointerCapture(c.pid); } catch (err) { /* 没有真的指针（合成的事件）：照常 */ } }
      if (npcSpeaking()) { stopPlayback(); stopReplay(); }                 // 打断岛民
      if (c.say && G.stopSay) G.stopSay();                                 // 照着说：示范还在放就停（别录进去，当成是他说的）
      if (c.responding) { wsSend({ type: 'cancel' }); c.responding = false; }
      // iPhone 来电、Siri 以后是 'interrupted'，不只是 'suspended'
      if (MIC.ctx && MIC.ctx.state !== 'running' && MIC.ctx.state !== 'closed') { const p = MIC.ctx.resume(); if (p && p.catch) p.catch(() => {}); }
      if (OUT.ctx && OUT.ctx.state === 'suspended') OUT.ctx.resume();
      MIC.buf = []; MIC.len = 0; MIC.rec = []; MIC.recLen = 0; MIC.got = 0; MIC.st = { pos: 0 }; MIC.on = true; c.pressAt = Date.now();
      mic.classList.add('on'); mic.textContent = tx('tk.mic.on');
      // 一按下就出现自己的气泡，说的话边说边冒出来
      c.live = bubble('you wait', '🎤 …'); c.pend.push(c.live);
    };
    const up = () => {
      if (!c.holding) return;
      c.holding = false;
      mic.classList.remove('on'); mic.textContent = tx('tk.mic');
      const b = c.live; c.live = null;
      const stop = () => { MIC.on = false; flushMic(); const rec = MIC.rec ? { chunks: MIC.rec, len: MIC.recLen, rate: MIC.rate } : null; MIC.rec = null; return rec; };
      if (Date.now() - c.pressAt < 400) { stop(); wsSend({ type: 'commit' }); if (b) { b.remove(); dropPend(c, b); } status(tx('tk.st.short')); return; }
      if (b && !b._has) b.textContent = '……';
      status(tx('tk.st.think'));
      // 手指常常比最后一个音先离开，声音从麦克风到这里也要一小会儿：松手后再收 0.2 秒才交
      const tm = setTimeout(() => c.tail && c.tail(), 200);
      c.tail = () => {
        clearTimeout(tm); c.tail = null;
        if (C !== c) return;   // 聊天已经关了
        const rec = stop(); wsSend({ type: 'commit' }); saidIn(rec);
        // 这一句的声音跟着气泡走，最后的结果到了就扔掉。不到 0.3 秒的那边不收（talk-core 的 commit），也不会有回话：按没说上算，别让气泡一直挂着
        if (MIC.got >= MIC.rate * 0.3 || !(MIC.ctx || MIC.bad)) { if (b) b._pcm = rec; return; }
        // 按住了却一点声音都没收到（iPhone 放过别的声音、来过电话以后会这样）：说清楚、重开麦克风。
        // 收完这 0.2 秒才下结论：画面忙的时候，松手这一下会排到已经录好的声音前面
        if (b) { b.remove(); dropPend(c, b); }
        if (c.ending) return;
        if (MIC.got) { status(tx('tk.st.short')); return; }
        status(tx('tk.st.nosound'));
        micClose(); micOpen().then(() => { if (!C) micClose(); }, () => { MIC.bad = true; });
      };
      if (c.say) typeShut();
    };
    mic.addEventListener('pointerdown', down);
    mic.addEventListener('contextmenu', e => e.preventDefault());   // 安卓长按会弹菜单 / 选字，按住说话时不要
    mic.addEventListener('pointerup', up);
    ['pointerleave', 'pointercancel'].forEach(t => mic.addEventListener(t, e => { if (c.holding && e.pointerId === c.pid) up(); }));   // 别的指针（停着没按的鼠标）离开不算
    c.key = e => { if (e.code === 'Space' && !$('#tk-hc') && document.activeElement !== $('#tk-in')) { e.preventDefault(); if (e.type === 'keydown' && !e.repeat) down(e); if (e.type === 'keyup') up(); } };
    document.addEventListener('keydown', c.key); document.addEventListener('keyup', c.key);
    // 打字时弹出软键盘：输入框留在看得见的地方（横屏时屏幕只剩一小条）
    const toBottom = () => { const i = $('#tk-in'), b = $('#tk-log'); if (b) b.scrollTop = b.scrollHeight; if (i) i.scrollIntoView({ block: 'nearest' }); };
    $('#tk-in').addEventListener('focus', () => setTimeout(toBottom, 300));
    c.resize = () => { if (document.activeElement === $('#tk-in')) toBottom(); };   // 键盘弹出来、屏幕变矮：最新的一句留在看得见的地方
    window.addEventListener('resize', c.resize);
    $('#tk-type').addEventListener('submit', e => {
      e.preventDefault();
      if (c.ending || c.done) return;
      const inp = $('#tk-in'), t = inp.value.replace(/\s+/g, ' ').trim(); if (!t) return;
      if (!c.ws || c.ws.readyState !== 1) { status(tx('tk.st.notyet')); return; }
      if (npcSpeaking()) { stopPlayback(); stopReplay(); }
      if (c.responding) { wsSend({ type: 'cancel' }); c.responding = false; }
      // 打字的标上 typed：不算开口句数、不给金币、不开锁（规则在 talk-core 的 judge）
      wsSend({ type: 'text', text: t }); bubble('you typed', t); c.turns.push({ who: 'you', text: t, typed: true }); inp.value = '';
      countLog('typedLines');
      if (c.say) sayTyped(c, t);
      worry(c, t); if (c.halt) return;   // 停下了：不再发
      checkSteps(c);
      status(tx('tk.st.think'));
    });
  }
  // 打开打字框（麦克风能用时要点「麦克风用不了？点这里打字」才出来）
  function typeOpen(focus) {
    const f = $('#tk-type'), n = $('#tk-typenote'), l = $('#tk-typeopen');
    if (f) f.hidden = false; if (n) n.hidden = false; if (l) l.hidden = true;
    const b = C && C.say && $('#tk-ov .tk-box'); if (b) { b.classList.add('typing'); sayDraw(C); }   // 照着说的卡片收成一小条
    if (focus) { const i = $('#tk-in'); if (i) i.focus(); }
  }

  // 照着说：打字框开过、又用话筒说了一句——打字框收回去（里面没有没发的字），卡片变回整张（松手以后才收：按着的时候话筒不能挪）
  function typeShut() {
    const f = $('#tk-type'), n = $('#tk-typenote'), l = $('#tk-typeopen'), b = $('#tk-ov .tk-box'), i = $('#tk-in');
    if (!b || !b.classList.contains('typing') || (i && i.value.trim())) return;
    if (i) i.blur();   // 键盘还弹着就按了话筒：按住话筒不会挪走焦点，自己收
    if (f) f.hidden = true; if (n) n.hidden = true; if (l) l.hidden = false;
    b.classList.remove('typing'); sayDraw(C);
  }

  // 岛民开始说一句：示范还在放就停（照着说；岛民的话先听）
  function npcStart(c) {
    if (!c.responding) { c.hush = false; if (c.say && G.stopSay) G.stopSay(); }
    c.responding = true;
  }

  // 学习者的气泡等不到最后的听写结果（2026-11-24 老板的截图：他说「¿De dónde eres?」，岛民听懂了、答了，可气泡停在边说边出的
  // 「te donde eres」——没有标点、没有重音，是还没定下来的字；这一句也没算进开口句数）。实时听写偶尔不给最后那一下。
  // 岛民答完 3 秒还没来：别的课把这一句的声音整段再认一遍（和口语题同一个整段识别，按这门语言，出来的带标点和重音），
  // 认不出来就用边说边出的字（英语课 2026-12-21 起也按英语整段再认）。定下来以后照常算句数、词卡、打勾；
  // 最后的结果晚到了只改字（上面 'you' 那一段的 c.soft）。服务器那边的记录里没有这一句（评语、句数以服务器的为准时会少算它）
  async function settleHeard(c, b) {
    if (c !== C || c.ending || !b.isConnected || !b.classList.contains('wait') || b._settling) return;
    b._settling = true;
    let text = '';
    const pcm = b._pcm, lang = c.lang ? (G.lang && G.lang.asr ? G.lang.asr.cloud : '') : 'en';
    if (lang && pcm && pcm.len > pcm.rate * 0.3 && cloudSR()) {
      try { const r = await wholeAsr(pcm.chunks, pcm.len, pcm.rate, lang); text = (r && r.text) || ''; } catch (e) { text = ''; }
    }
    b._settling = false;
    if (c !== C || !b.isConnected || !b.classList.contains('wait')) return;   // 等的时候最后的结果到了
    text = snapHeard(c, String(text || (b._has ? b.textContent : '') || '').trim());   // 一个字都没来过的气泡里只有「……」，不是他说的话
    if (!text) return;
    b.textContent = text; b.classList.remove('wait'); b._pcm = null; dropPend(c, b);
    const turn = { who: 'you', text };
    b._turn = turn;
    // 这一句是在岛民那句回答之前说的：插在它前面（打勾的模型按先后看）
    c.turns.splice(c.turns.length && c.turns[c.turns.length - 1].who === 'npc' ? c.turns.length - 1 : c.turns.length, 0, turn);
    if (b._item) { c.soft = c.soft || {}; c.soft[b._item] = b; }
    const bad = worry(c, text); if (c.halt) return;
    heard(c, text, bad);
    stick();
  }
  // 岛民都答完了，这一句还一个字没来。真没出声（按着没说、杂音）：气泡删掉。出过声的：是听写自己没给结果，别当成他没说——
  // 整段声音自动再认一遍（settleHeard）；还是认不出来，气泡留着、写明不怪他，请他接着聊。结果晚到了照常填进来、照常算句数
  async function lostHeard(c, b) {
    if (c !== C || !b.isConnected) return;
    const pcm = b._pcm, m = voiceMeter();
    if (pcm) { let t = 0; pcm.chunks.forEach(d => { t += d.length / pcm.rate * 1000; m.add(rmsOf(d), d.length / pcm.rate, t); }); }
    if (m.on == null || m.all < 0.3) { b.remove(); dropPend(c, b); return; }
    await settleHeard(c, b);
    if (c !== C || !b.isConnected || b._has || !b.classList.contains('wait')) return;
    b._lost = true; b._pcm = null; b.textContent = tx('tk.you.lost'); stick();
  }
  // 孩子用语音说了一句（识别结果）：算句数、目标词卡片变绿、实时打勾
  // bad：这一句弹了求助卡——不数、不当「今天最长的一句」存下来
  function heard(c, text, bad) {
    if (!bad) countLine(text);
    markWords(c, text);
    // 说了中文（周报：中文句数）。别的课：学中文的不数；学日语的全是汉字、没有假名才算（汉字本来就是日语的字）
    if (c.lang ? c.lang !== 'zh' && /[㐀-鿿]/.test(text) && !(c.lang === 'ja' && /[ぁ-ゖァ-ヺ]/.test(text)) : /[㐀-鿿]/.test(text)) countLog('chatSaidZh');
    if (c.say) sayHeard(c);
    checkSteps(c);
  }
  // 今天用语音说的英语句子：≥3 个英文词、不含中文；同一句话一天只算一次。说满 6 句弹一句
  function countLine(text) {
    const core = Core(), cl = CL();
    // 别的课：算不算一句按这门语言的规则（talk-core 的 isLine 第 3 个参数，TALK.md §2 的表）；同一句的键、一句有多长（西语几个词，日语、中文几个字）交给这门语言的模块
    if (!(cl ? isLineOf(text, chatLv()) : core.isLine(text, chatLv()))) return false;   // 按能力走的入门 / 初级：1 个、2 个英文词就算一句
    const T = state(), d = G.dayStr(), key = cl ? String(G.lang.key ? G.lang.key(text) : text).slice(0, 80) : String(text).toLowerCase().replace(/[^a-z' ]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!T.seen || T.seen.d !== d) T.seen = { d, h: [] };
    if (T.seen.h.includes(key)) return false;
    T.seen.h.push(key); if (T.seen.h.length > 80) T.seen.h.shift();
    const L = G.dayLog(), before = L.voiceLines || 0, n = cl ? (G.lang.countUnits ? G.lang.countUnits(text) : 1) : core.enWords(text).length;
    L.voiceLines = before + 1; L.voiceWords = (L.voiceWords || 0) + n;
    if (n > (L.voiceMax || 0)) { L.voiceMax = n; L.voiceBest = String(text).slice(0, 160); }   // 今天说的最长的一句（周报用）
    G.save();
    progress();
    if (before < NEED && before + 1 >= NEED) {
      G.toast(tx('tk.toast.done', { n: NEED }));
      if (G.renderTop) G.renderTop();
    }
    return true;
  }
  const norm = s => String(s || '').toLowerCase().replace(/[’]/g, "'").replace(/[^a-z' ]/g, ' ').replace(/\s+/g, ' ').trim();
  // 孩子说到目标词：卡片变绿（四个词以上的短语对上前三个词就算）
  // 别的课：西语按词比（带重音的字母照样是字母）；日语、中文没有空格，去掉标点以后看这句话里有没有这个词
  // （西语不看重音符号：识别出来的字有时不带）
  const normL = (s, latin) => { s = String(s || '').normalize('NFKC').toLowerCase(); if (latin) s = s.normalize('NFD').replace(/\p{M}+/gu, ''); return s.replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); };
  // 西语（2026-11-21 西语译者：照着示范句说一遍，121 张委托词卡里 43 张不变绿）：冠词不算词——卡片「la gorra」遇到「una gorra」、
  // 「el dueño」遇到「al dueño」都要变绿；「del」「al」当成「de」「a」（卡片「al lado de」遇到「al lado del parque」）。
  // 卡片和听到的话两边一样处理。带重音的「él」（他）不是冠词：先认冠词再去重音。卡片上的「…」「¿」「?」不是字母，本来就不算词
  const ES_ART = new Set(['el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas']);
  const esWords = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim().split(' ')
    .filter(w => w && !ES_ART.has(w)).map(w => normL(w, true)).map(w => (w === 'del' ? 'de' : w === 'al' ? 'a' : w)).filter(Boolean);
  // 这张词卡在这句话里说到了没有（别的课）：lang 是哪门语言，latin 是不是拉丁字母的语言
  // 语言模块自己有 hasWord 这条规矩的（日语，lang-ja.js：按读音比——词卡写假名、识别结果写成汉字也要变绿）问它；它出错就照下面按写法比
  function wordHit(w, text, lang, latin) {
    const L = G && G.lang;
    if (L && typeof L.hasWord === 'function') {
      try { return !!L.hasWord(w, text, { lex: G.lexNow ? G.lexNow() : null, entry: G.entryOf ? G.entryOf(w) : null }); } catch (e) { /* 按写法比 */ }
    }
    if (lang === 'es') { const p = esWords(w).slice(0, 3).join(' '); return !!p && (' ' + esWords(text).join(' ') + ' ').includes(' ' + p + ' '); }
    const sq = s => (latin ? ' ' + normL(s, true) + ' ' : normL(s).replace(/ /g, ''));
    const p = latin ? ' ' + normL(w, true).split(' ').slice(0, 3).join(' ') + ' ' : sq(w);
    return !!p.trim() && sq(text).includes(p);
  }
  // 气泡里显示的字：听写出来的和这段聊天里现成的一句话（小步骤的示范句、词卡）是同一句、只差写法（大小写、标点、重音符号），
  // 或者只有一个词差一个容易听混的辅音——照现成的那句显示（2026-11-24 老板：「AI 听出来了，但是识别错了」：他说「¿De dónde eres?」，
  // 岛民听懂了，气泡是「te donde eres」）。
  // 为什么不让听写的模型看着这几句话听（corpus.text）：实测它管用（说得快、有杂音时「¡Hey, dónde eres?」能听回「¿De dónde eres?」），
  // 可声音不清楚时它会把给它看的那几句话整段照抄出来——学的人没说的话进了气泡，句数和打勾也跟着算，不行。
  // 这里只改写法、不猜话：词数要一样，最多一个词不一样，而且那个词只差一个字母、是下面这几对里的；只管拉丁字母的语言（西语）
  const CONF = ['td', 'pb', 'cg', 'kg', 'qg', 'bv', 'sz', 'sc', 'zc', 'mn', 'lr'];
  const confusable = (a, b) => {
    if (a.length !== b.length) return false;
    let d = -1;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { if (d >= 0) return false; d = i; }
    return d >= 0 && (CONF.includes(a[d] + b[d]) || CONF.includes(b[d] + a[d]));
  };
  function snapHeard(c, text) {
    try {
      if (!c || !c.lang || !G || !G.lang || G.lang.script !== 'latin') return text;
      const hw = normL(text, true).split(' ').filter(Boolean);
      if (!hw.length) return text;
      const known = [...new Set(((c.goal && c.goal.steps) || []).map(s => s && s.en).concat(c.npc.words || [], sayLines(c)).filter(p => typeof p === 'string' && p))];
      let near = '';
      for (const p of known) {
        const pw = normL(p, true).split(' ').filter(Boolean);
        if (pw.length !== hw.length) continue;
        let diff = 0, ok = true;
        for (let i = 0; i < pw.length && ok; i++) { if (pw[i] === hw[i]) continue; if (pw.length >= 2 && confusable(pw[i], hw[i])) diff++; else ok = false; }
        if (!ok || diff > 1) continue;
        if (!diff) return p;   // 同一句，只差写法
        near = near || p;
      }
      return near || text;
    } catch (e) { return text; }
  }
  // 这张词卡在这句话里说到了没有：卡片变绿、聊完的成绩单「用上的词」都用这一个判断
  // 英语课：四个词以上的短语对上前三个词就算；别的课按 wordHit（这门语言的规矩）
  function hitWord(c, w, text) {
    if (c.lang) return wordHit(w, text, c.lang, !!(G.lang && G.lang.script === 'latin'));
    let p = norm(w).split(' ').filter(Boolean); if (!p.length) return false;
    if (p.length >= 4) p = p.slice(0, 3);
    return (' ' + norm(text) + ' ').includes(' ' + p.join(' ') + ' ');
  }
  function markWords(c, text) {
    (c.npc.words || []).forEach((w, k) => {
      if (hitWord(c, w, text)) { const el = document.querySelector('.tk-w[data-i="' + k + '"]'); if (el) el.classList.add('hit'); }
    });
  }
  // 这段聊天用上了哪几张词卡：只看他用语音说的（打字的不算，和句数、打勾一样）
  function usedWords(c) {
    const said = c.turns.filter(t => t.who === 'you' && !t.typed && t.text).map(t => t.text);
    return (c.npc.words || []).filter(w => said.some(s => hitWord(c, w, s)));
  }
  // 用上过的词（成绩单的「第一次用上」、家长页「这一周新用上的词」）：S.talk.used = { 键: { d 第一次用上的那天, w 卡片上的写法 } }，最多留 USED_MAX 个（满了先丢最早的）
  const USED_MAX = 400;
  const usedKey = (c, w) => (c.lang ? normL(w, !!(G.lang && G.lang.script === 'latin')) : norm(w)).slice(0, 60);
  function noteUsed(c, words) {
    const T = state(), d = G.dayStr(), nw = [];
    if (!T.used || typeof T.used !== 'object') T.used = {};
    words.forEach(w => { const k = usedKey(c, w); if (!k || T.used[k]) return; T.used[k] = { d, w: String(w).slice(0, 60) }; nw.push(w); });
    const ks = Object.keys(T.used);
    if (ks.length > USED_MAX) ks.sort((a, b) => String(T.used[a].d).localeCompare(String(T.used[b].d))).slice(0, ks.length - USED_MAX).forEach(k => delete T.used[k]);
    return nw;
  }

  // ---------- 小步骤实时打勾：每说一句，和岛民的回答同时，让便宜的模型看一眼哪几步做到了 ----------
  async function stepCall(c) {
    const core = Core(), turns = c.turns.slice(-30), n = c.goal.steps.length;
    try {
      if (direct()) {
        const body = core.stepsBody(c.base, c.goal.i, turns, c.ui, c.w); if (!body) return [];
        const r = await nativePost(core.EVAL_URL, JSON.stringify(body), 12000);
        if (!r.ok) { noteAi('steps', r.text); return []; }
        const j = JSON.parse(r.text); textUse(j);
        return core.parseSteps(j, n);
      }
      if (relayHttp()) {
        // 别的课：多带一个 lang（课程的单元角色服务器按 id 就知道语言；地图上的人只有名字，靠它知道这段聊的是哪门语言）
        // 上完课去用一用：u 是那几句（服务器照它拼一句一步，和界面上的对得上）
        const r = await relayPost('/steps', { npc: c.npc.id, nm: c.npc.id === 'dyn' ? c.npc.name : undefined, u: (c.npc.desc && c.npc.desc.use) || undefined, q: c.npc.quest || undefined, g: c.goal.i, ui: c.ui !== 'zh' ? c.ui : undefined, lang: c.lang || undefined, scene: c.npc.scene || undefined, picks: (c.npc.scene && c.picks) || undefined, turns: turns.map(t => ({ who: t.who, text: t.text, typed: !!t.typed })) }, 12000);
        if (!r.ok) { noteAi('steps', 'HTTP ' + r.status + ' ' + r.text); return []; }
        return (JSON.parse(r.text).done || []).map(x => x | 0).filter(x => x >= 0 && x < n);
      }
    } catch (e) {}
    return [];
  }
  function checkSteps(c) {
    if (!c.goal.steps.length || c.done || c.ending || c.ticks.every(Boolean)) return;
    if (c.stepBusy) { c.stepAgain = true; return; }
    c.stepBusy = true;
    stepCall(c).then(idx => {
      c.stepBusy = false;
      const before = c.ticks.filter(Boolean).length;
      idx.forEach(k => { if (!c.ticks[k]) { c.ticks[k] = true; tick(k); } });
      const n = c.goal.steps.length, need = n <= 2 ? n : n - 1, now = c.ticks.filter(Boolean).length;
      if (c === C && !c.ending && before < need && now >= need) G.toast(tx(now === n ? 'tk.toast.all' : 'tk.toast.most'));
      if (c.say) sayChecked(c, now - before);
      if (c.stepAgain) { c.stepAgain = false; checkSteps(c); }
    });
  }
  function tick(k) {
    const li = document.querySelector('#tk-steps li[data-i="' + k + '"]'); if (!li || li.classList.contains('ok')) return;
    li.classList.add('ok'); const i = li.querySelector('i'); if (i) i.textContent = '✅';
  }

  // ---------- 💬 照着说（2026-12-17，tools/course/STARTER.md「照着说」）----------
  // 零基础的人打开聊天：岛民说了一句，他不知道能说什么。话筒上面放一张卡片，只给一句——下一个没做到的小步骤的示范句、意思、🔊 🐢；
  // 做到了（还是原来那套打勾）打个 ✓ 换下一步；说了两次还没打上勾，给一个短一点的说法、或者先说下一句。
  // 岛民问的不是这一句能答的：🆘 换成「求助的话」（听不懂 / 再说一遍 / 我不知道……，课前讲解里的那几句）。
  // 谁看得到：G.sayOn()（第 0 级、新手照顾、一步一步学；设置「照着说」）；别的人话筒下面有一个「给我一句能说的」，点一下就开。
  // 句子全是现成的数据（talk-say.js 只补意思和短的说法），不问 AI、不改提示词；句数、打勾、星星的规矩一条没变。
  // c.say：k 现在这一步（-1 = 都做到了）、skip 先跳过的、tries 说了几次没打上勾、said 说了还没等到打勾结果的、typed 打了几句别的字、short 用短的那句、
  //        help 求助的话第几句（-1 = 不在看）、ask 岛民刚问了问题、ok 正在打 ✓、shown 这段聊天里出来过
  const sayOnNow = () => !!(G && G.sayOn && G.sayOn());
  const helpLines = () => { try { return (G.helpLines && G.helpLines()) || []; } catch (e) { return []; } };
  // 句子里的格子填什么：游戏里的昵称、跟着走的怪兽的名字（都不是真的个人信息）
  function sayWho() {
    try {
      const S = G.S, m = S.mon || {}, box = m.box || [], L = (m.team || []).map(u => box.find(x => x.uid === u)).find(x => x && !x.egg);
      return { name: (S.player && S.player.name) || '', mon: L ? L.nick || ((window.DEX && DEX.byId[L.sp]) || {}).en || '' : '' };
    } catch (e) { return {}; }
  }
  // 第 k 步照着说的那句 { t, zh, en, s 短的 }；这一步没有示范句是 null
  function sayOf(c, k) {
    const s = c.goal.steps[k]; if (!s || !s.en || !window.TALK_SAY) return null;
    const q = c.npc.quest && window.QUESTS ? QUESTS.byId[c.npc.quest] : null;
    return TALK_SAY.of(c.lang || 'en', s.en, q && q.steps[k] ? q.steps[k][1] : '', sayWho());
  }
  // 卡片上的意思：中文界面给中文；别的界面，别的课给英文、英语课没有（就是在学这门语言）；界面语言就是在学的语言也没有
  const sayMean = r => (zhUi() ? r.zh : CL() && CL() !== uiNow() ? r.en : '') || '';
  const sayCur = c => { const S = c.say, r = S.k >= 0 ? sayOf(c, S.k) : null; return r && S.short && r.s ? r.s : r; };
  // snapHeard 认得的现成句子多加短的那几句
  function sayLines(c) { return c.say ? c.goal.steps.map((s, k) => sayOf(c, k)).filter(r => r && r.s).map(r => r.s.t) : []; }
  // 最开头（第 0 级）：完整的那句太长（英语、西语 6 个词以上，日语、中文一口气说不下来的），先给短的
  function sayLong(t) {
    if (!(G.S.place && G.S.place.lv === 0)) return false;
    const l = CL();
    return l === 'ja' ? t.length > 13 : l === 'zh' ? t.length > 9 : t.trim().split(/\s+/).length > 6;
  }
  const sayNeed = c => { const n = c.goal.steps.length; return n <= 2 ? n : n - 1; };
  function sayNext(c) {
    const S = c.say, todo = c.goal.steps.map((s, k) => k).filter(k => !c.ticks[k] && sayOf(c, k));
    const a = todo.filter(k => !S.skip.includes(k)), b = S.skip.filter(k => todo.includes(k));
    S.k = a.length ? a[0] : b.length ? b[0] : -1;
    saySeat(c);
  }
  function saySeat(c) {
    const S = c.say, r = S.k >= 0 ? sayOf(c, S.k) : null;
    S.tries = S.typed = 0; S.help = -1; S.ok = false; S.short = !!(r && r.s && sayLong(r.t));
  }
  function sayInit(c) {
    c.say = { k: -1, skip: [], tries: 0, said: 0, typed: 0, short: false, help: -1, ask: false, ok: false, shown: false };
    if (!c.goal.steps.some((s, k) => sayOf(c, k))) { c.say = null; return; }   // 一句示范句都没有（老服务器上别的课的路人）：没有卡片
    sayNext(c); sayDraw(c);
  }
  function sayDraw(c) {
    const el = $('#tk-say'), box = $('#tk-ov .tk-box'), S = c && c.say; if (!el || !box || !S || c !== C) return;
    const live = !c.ending && !c.done, on = live && sayOnNow(), esc = G.esc;
    el.hidden = !on; box.classList.toggle('say-on', on);
    { const b = $('#tk-say-on'); if (b) b.hidden = on || !live; }
    { const b = $('#tk-sos'); if (b) b.hidden = on && S.k >= 0 && !box.classList.contains('typing'); }   // 求助的话卡片上就有（都做到了、打字框开着时卡片上没有）
    document.querySelectorAll('#tk-steps li').forEach((li, k) => li.classList.toggle('now', on && k === S.k));
    if (!on) return;
    S.shown = true;
    const H = helpLines(), h = S.help >= 0 ? H[S.help] : null, r = h || sayCur(c), full = S.k >= 0 ? sayOf(c, S.k) : null;
    const btn = (act, key, cls, d) => '<button type="button" data-act="' + act + '"' + (cls ? ' class="' + cls + '"' : '') + (d ? ' data-d="' + d + '"' : '') + '>' + hx(key) + '</button>';
    el.classList.toggle('ok', S.ok); el.classList.remove('more');
    const head = '<div class="tk-say-h"><b>' + hx(S.ok ? 'tk.say.ok' : !r ? 'tk.r.all' : h ? 'tk.say.sos.h' : 'tk.say.h') + '</b><span>' + (r && !h ? esc(stepTxt(c.goal.steps[S.k], S.k)) : '') + '</span>' +
      '<button type="button" class="tk-say-x" data-act="talk_say_off" aria-label="' + hx('tk.say.off') + '" title="' + hx('tk.say.off') + '">✕</button></div>';
    if (!r) { el.innerHTML = head + '<div class="tk-say-r"><div class="tk-say-t"><div class="tk-say-m">' + hx('tk.say.done') + '</div></div></div><div class="tk-say-f">' + btn('talk_end', 'tk.say.end', 'hot') + '</div>'; return; }
    const mean = sayMean(r), left = c.goal.steps.filter((s, k) => k !== S.k && !c.ticks[k] && sayOf(c, k)).length, stuck = S.tries >= 2;
    el.innerHTML = head +
      '<div class="tk-say-r"><div class="tk-say-t"><div class="tk-say-s">' + rbl(r.t) + '</div>' + (mean ? '<div class="tk-say-m">' + esc(mean) + '</div>' : '') + '</div>' +
      '<div class="tk-say-b"><button type="button" data-act="talk_say" aria-label="' + hx('tk.say.play') + '" title="' + hx('tk.say.play') + '">🔊</button>' +
      '<button type="button" data-act="talk_say" data-slow="1" aria-label="' + hx('tk.say.slow') + '" title="' + hx('tk.say.slow') + '">🐢</button></div></div>' +
      '<div class="tk-say-f">' + (h ? (H.length > 1 ? btn('talk_say_sos', 'tk.say.other', '', 'go') : '') + btn('talk_say_sos', 'tk.say.back', '', 'back')
        : (full.s && (stuck || S.short) ? btn('talk_say_len', S.short ? 'tk.say.full' : 'tk.say.short', stuck && !S.short ? 'hot' : '') : '') +
          (stuck && left ? btn('talk_say_next', 'tk.say.next') : '') +
          (stuck && !left && c.ticks.filter(Boolean).length >= sayNeed(c) ? btn('talk_end', 'tk.say.end') : '') +
          (H.length ? btn('talk_say_sos', 'tk.say.sos', S.ask ? 'hot' : '', 'go').replace(/>(\S+) (.*)<\//, ' aria-label="' + hx('tk.say.sos') + '">$1<i> $2</i></') : '')) + '</div>';
    el.classList.toggle('more', el.querySelectorAll('.tk-say-f button').length > 1);   // 按钮不止一个：横屏时放到句子下面另起一行
    stick();
  }
  // 岛民说完一句：最后一句是问句就把 🆘 亮起来（这一步的话不一定答得上他问的）
  function sayAsked(c, text) { const S = c.say, v = /[?？]["”』」)）\s]*$/.test(String(text).trim()); if (S.ask !== v) { S.ask = v; sayDraw(c); } }
  // 他说了一句（语音）：说的是求助的话就回到这一步、不算没说准；别的等打勾的结果
  function sayHeard(c) { const S = c.say; if (S.help >= 0) { S.help = -1; sayDraw(c); } else S.said++; }
  // 他打字发了一句（麦克风用不了的人）：打字不打勾（规矩没变），可卡片不能一直停在第一句——照着打对了、或者打了两句别的，就换下一句（不打 ✓，转一圈还会回来）
  const sayKey = t => String(t).normalize('NFD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  function sayTyped(c, t) {
    const S = c.say; if (S.ok || S.k < 0) return;
    if (S.help >= 0) { S.help = -1; sayDraw(c); return; }
    const r = sayOf(c, S.k), same = [r.t, r.s && r.s.t].some(x => x && sayKey(x) === sayKey(t));
    if (same || ++S.typed >= 2) { saySkip(S, c); sayDraw(c); }
  }
  function saySkip(S, c) { S.skip = S.skip.filter(k => k !== S.k).concat(S.k); sayNext(c); }
  // 打勾的结果回来了（gained 新打上几个勾）：这一步做到了 → ✓ 停一下再换下一步；说了、一个都没打上 → 记一次，两次就给短的 / 先说下一句
  function sayChecked(c, gained) {
    const S = c.say, said = S.said; S.said = 0;
    if (c !== C || c.ending || c.done || S.ok) return;
    if (S.k >= 0 && c.ticks[S.k]) {
      S.ok = true; S.help = -1; sayDraw(c);
      setTimeout(() => { if (c === C && c.say.ok) { sayNext(c); sayDraw(c); } }, CFG.sayOk);
    } else if (said && !gained) { S.tries++; if (S.tries >= 2) sayDraw(c); }
  }
  function sayPlay(c, slow) {
    const S = c && c.say, r = S && (S.help >= 0 ? helpLines()[S.help] : sayCur(c));
    if (!r || !G.say || c.holding) return;
    stopPlayback(); stopReplay();
    if (c.responding) c.hush = true;
    G.say(r.t, slow ? 0.6 : 0, '', !!c.lang);
  }
  function sayAct(fn) { const c = C, S = c && c.say; if (!S || S.ok || c.ending || c.done) return; fn(S, c); sayDraw(c); }
  function saySet(on) { G.S.settings.sayalong = on; G.save(); const c = C; if (c && c.say) { if (on) sayNext(c); sayDraw(c); } }
  // 点目标里的一个小步骤：卡片换到那一步、念那一句（已经做到的照旧念示范句）
  function sayJump(c, k) {
    const S = c.say; if (!S || !sayOnNow() || c.ending || c.done || S.ok || c.ticks[k] || !sayOf(c, k)) return false;
    if (S.k !== k) { S.skip = S.skip.filter(x => x !== k); S.k = k; saySeat(c); } else S.help = -1;
    sayDraw(c); sayPlay(c, false);
    return true;
  }
  function sayState(c) { const S = c.say, r = S.help >= 0 ? helpLines()[S.help] : sayCur(c); return { on: sayOnNow(), k: S.k, tries: S.tries, short: S.short, help: S.help, ask: S.ask, ok: S.ok, t: r ? r.t : '', mean: r ? sayMean(r) : '', skip: S.skip.slice() }; }

  // ---------- 点岛民的话看中文（翻译一次就记住） ----------
  // 别的课（TALK.md §3、§4）：请求里多带 lang（这句话是哪门语言）和 ui（翻成哪种界面语言：中文界面翻成中文，英语界面翻成英文），
  // 回来的还在 zh 那一格里；记住的译文按界面语言分开。英语课的请求和以前一字不差
  const ZHC = {};
  async function translate(text) {
    const cl = CL(), ck = cl ? uiNow() + '|' + text : text;
    if (ZHC[ck]) return ZHC[ck];
    const core = Core(); let zh = '';
    try {
      if (direct()) {
        const r = await nativePost(core.EVAL_URL, JSON.stringify(cl ? core.zhBody(text, { lang: cl, ui: uiNow(), who: g13() }) : g13() ? core.zhBody(text, { who: g13() }) : core.zhBody(text)), 10000);
        if (r.ok) { const j = JSON.parse(r.text); textUse(j); zh = core.parseZh(j); } else noteAi('zh', r.text);
      } else if (relayHttp()) {
        const r = await relayPost('/zh', cl ? { text, lang: cl, ui: uiNow() } : { text }, 10000);
        if (r.ok) zh = String(JSON.parse(r.text).zh || ''); else noteAi('zh', 'HTTP ' + r.status + ' ' + r.text);
      }
    } catch (e) { zh = ''; }
    zh = String(zh || '').trim().slice(0, 200);
    if (zh) ZHC[ck] = zh;
    return zh;
  }
  async function showZh(b) {
    if (!b || !b._text || b._busy || !canZh()) return;   // 英语课只翻成中文：别的界面语言不出这个；别的课翻成界面语言
    let z = b.querySelector('.tk-zh');
    if (z && !z._fail) { z.hidden = !z.hidden; stick(); return; }
    if (z) z.remove();
    z = document.createElement('small'); z.className = 'tk-zh'; z.textContent = tx('tk.zh.busy'); b.appendChild(z); b._busy = true;
    const zh = await translate(b._text);
    b._busy = false;
    if (zh) { z.textContent = zh; countLog('chatZh'); }
    else { z.textContent = tx('tk.zh.fail'); z._fail = true; }
    stick();
  }

  // ---------- 求助卡（2026-12-25，公开版）----------
  // 他说到想伤害自己、有人伤害他这类话：聊天上面弹一张卡，写着可以打给谁，要他自己关。服务器听到了发 help，手机上也查一遍（同一份词表：talk-core 的 helpKind）；
  // 同一段里又说到一次（服务器发 help_end，或者手机自己数到第二句）：这段聊天就停在这里（halt），卡片留着。
  // 弹过卡这件事手机上不记：不进记录、不进周报、不告诉谁。说过难过的话的那一段，岛民不记（remember）、也不拿他的话去当复习的句子（settle）
  function worry(c, text) {
    if (!cloudOn() || c !== C || c.ending || c.done) return false;
    let bad = false; const K = Core(), w = whoB().who;
    try { bad = K.helpKind ? !!K.helpKind(text, w) : K.worried([{ who: 'you', text }], w); } catch (e) { bad = false; }
    if (!bad) return false;
    c.hcN = (c.hcN || 0) + 1; const end = c.hcN >= 2;
    if (end) halt(c);
    helpCard(c, null, end);
    return true;
  }
  function helpCard(c, m, end) {
    if (c !== C) return;
    const n = c.turns.filter(t => t.who === 'you').length, old = $('#tk-hc');
    // 手机和服务器说的是同一句：只弹一次
    if (!end && (old || c.hcAt === n)) return;
    c.hcAt = n; c.helped = true;
    if (old) old.remove();
    stopPlayback(); stopReplay(); if (G.stopSay) G.stopSay();
    if (c.holding) { MIC.on = false; c.holding = false; const b = $('#tk-mic'); if (b) { b.classList.remove('on'); b.textContent = tx('tk.mic'); } if (c.live) { c.live.remove(); dropPend(c, c.live); c.live = null; } wsSend({ type: 'commit' }); }
    // 在美国：988 写大。网页上能点了拨号；iPhone 的外壳放行 tel: 以后（window.ECHO_DIAL）也能点，以前只写数字，不摆点了没反应的按钮
    const us = String((m && m.country) || whoB().sf || '').toUpperCase().slice(0, 2) === 'US', dial = !window.ECHO_IOS || window.ECHO_DIAL === true;
    const el = document.createElement('div');
    el.id = 'tk-hc'; el.className = 'tk-hc';
    el.innerHTML = '<div class="tk-hc-box" role="alertdialog" aria-modal="true" aria-labelledby="tk-hc-t" aria-describedby="tk-hc-p"><h2 id="tk-hc-t">' + hx('tk.hc.t') + '</h2>' +
      (us ? (dial ? '<a class="tk-hc-n" href="tel:988">988</a>' : '<b class="tk-hc-n">988</b>') : '') +
      '<p id="tk-hc-p">' + hx('tk.hc.p') + '</p>' + (end ? '<p class="tk-hc-e">' + hx('tk.hc.end') + '</p>' : '') +
      '<button class="btn" data-act="talk_hc_ok">' + hx('tk.hc.ok') + '</button><button class="link" data-act="talk_safety">' + hx('tk.foot.safe') + '</button></div>';
    document.body.appendChild(el);
    const b = el.querySelector('.btn'); if (b) try { b.focus({ preventScroll: true }); } catch (e) { /* 老的浏览器 */ }
  }
  // 聊不下去了（停住了、这里没开）：话筒和下面几个按钮按不了，打字框收起来，只剩「结束」
  function lockBtns() {
    ['#tk-mic', '#tk-help', '#tk-re', '#tk-slow', '#tk-sos'].forEach(s => { const b = $(s); if (b) b.disabled = true; });
    ['#tk-type', '#tk-typenote', '#tk-typeopen', '#tk-say', '#tk-say-on'].forEach(s => { const b = $(s); if (b) b.hidden = true; });
  }
  // 停住这段聊天：不写评语、不给星星、不存记录
  function halt(c) {
    if (c !== C) return;
    c.halt = c.done = c.ended = true; c.tail = null; c.holding = false; MIC.on = false;
    clearTimeout(c.evalTimer); clearInterval(c.minT); clearInterval(c.pingT);
    stopPlayback(); stopReplay(); micClose();
    lockBtns();
    c.pend.forEach(b => { if (!b._has) b.remove(); }); c.pend = [];
    status(tx('tk.hc.end'));
    try { if (c.ws) c.ws.close(); } catch (e) { /* 已经断了 */ }
  }
  // 「我知道了」：卡片收起来；聊天已经停了的，一起关掉
  function helpOk() { const el = $('#tk-hc'); if (el) el.remove(); if (C && C.halt) close(); }
  // 安全说明（pages/safety-*.html）：setup.js 那个看文书的框；它还不认 safety 的时候照样子自己开一个（关掉也是它的 suDocClose）
  function safetyDoc() {
    try { if (window.EchoSetup && EchoSetup.openDoc) { if (EchoSetup.closeDoc) EchoSetup.closeDoc(); EchoSetup.openDoc('safety'); } } catch (e) { /* 自己开 */ }
    if ($('#su-doc')) return;
    const el = document.createElement('div'), h = hx('tk.foot.safe');
    el.id = 'su-doc'; el.className = 'su-doc';
    el.innerHTML = '<div class="su-doc-bar"><b>' + h + '</b><button class="btn small" data-act="suDocClose">' + hx('g.close') + '</button></div><iframe src="pages/safety-' + (/^zh/.test(uiL()) ? 'zh' : 'en') + '.html" title="' + h + '"></iframe>';
    document.body.appendChild(el);
  }

  // ---------- 帮帮我：让岛民给一句能照着说的话（不算孩子说的） ----------
  function help() {
    const c = C;
    if (!c || !c.ready || c.ending || c.done || c.holding) return;
    if (Date.now() - (c.helpAt || 0) < 3000) return;
    c.helpAt = Date.now();
    if (npcSpeaking()) { stopPlayback(); stopReplay(); }
    if (c.responding) { wsSend({ type: 'cancel' }); c.responding = false; }
    wsSend({ type: 'help' });
    countLog('chatHelp');
    status(tx('tk.st.help'));
  }

  // ---------- 结束：返回键、切后台、点「结束」都走这里（结束并评价） ----------
  function end(why) {
    const c = C; if (!c) return false;
    if (c.done || c.ending) { close(); return true; }     // 评价已经出来了 / 老师还在看（评价到了在后台存好）
    if (!c.turns.some(t => t.who === 'you')) { close(); return true; }   // 一句都没说：没什么可存的
    c.ending = true; c.endWhy = why || 'btn';
    if (c.tail) c.tail();
    stopPlayback(); stopReplay(); MIC.on = false; c.holding = false;
    ['#tk-mic', '#tk-help', '#tk-re', '#tk-slow'].forEach(s => { const b = $(s); if (b) b.disabled = true; });
    if (c.say) sayDraw(c);   // 在写评语了：卡片收起来
    if (c.ws && c.ws.readyState === 1) {
      status(tx('tk.st.eval'));
      wsSend({ type: 'end', steps: c.ticks });
      // 老师太慢：先把这段存下来、照样算（晚到的评价还会补上）
      c.evalTimer = setTimeout(() => { if (!c.done) finishWith(c, null, null, null, 'timeout'); }, CFG.evalWait);
    } else finishWith(c, null, null, null, 'lost');
    return true;
  }
  // 安卓返回键（game.js 的 EchoBack 调）：聊天开着就「结束并评价」（评价出来了再按一次就关掉），返回 true；没开着返回 false
  // 聊天没开着：情景那几页开着就关它那一层（talk-scenes-ui.js）
  function endIfOpen() { if (!C) return !!(window.EchoScenes && EchoScenes.back && EchoScenes.back()); end('back'); return true; }
  function close() {
    const c = C; if (!c) return;
    C = null;
    clearInterval(c.minT); clearInterval(c.pingT);
    if (cloudOn() && ACC() && c.ready && c.current()) ACC().refresh();   // 用了几分钟：账号里的「今天还剩」更新
    if (c.ending && !c.done) c.bg = true;   // 老师还在看：连接先留着，评价到了在后台存好（最多等 CFG.evalWait）
    else { try { c.ws && c.ws.close(); } catch (e) {} }
    // 连上过、服务器真出错了，又一句都没能说：今天的聊天这一项免了
    if (!c.rec && c.upErr && navigator.onLine !== false) failDay(c);
    if (window.EchoMusic) EchoMusic.hold(false);
    if (c.key) { document.removeEventListener('keydown', c.key); document.removeEventListener('keyup', c.key); }
    if (c.resize) window.removeEventListener('resize', c.resize);
    stopPlayback(); stopReplay(); micClose();
    const ov = $('#tk-ov'); if (ov) ov.remove();
    if (G.renderHome && !$('#home').hidden) G.renderHome();
    if (!c.bg && !c.again && !c.halt) result(c);   // 委托：告诉大地图结果（评语还没到的等到了再说；点「再试一次」接着聊的先不说）
  }
  function failDay(c) { const L = G.dayLog(); L.chatFail = 1; L.chatFailWhy = c.errCode || 'closed'; G.save(); }
  // 没连上的原因记进今天的日志（学习锁、首页红条用）
  // 云端模式：聊天顶上「AI 今天还剩几分钟」（ready 里服务器给的 leftSec 往下数；不到 2 分钟数秒）
  function minTick(c) {
    const el = $('#tk-min');
    if (!el || c !== C || !c.cl || c.ending || c.done) { clearInterval(c.minT); return; }
    const s = Math.max(0, Math.round(c.cl.left - (Date.now() - c.cl.at) / 1000));
    el.hidden = false;
    el.textContent = s < 120 ? tx('ac.t.secs', { n: s }) : tx('ac.t.left', { n: Math.floor(s / 60) });
    el.classList.toggle('low', s <= 60);
  }
  // 云端模式：还没聊上就被服务器挡了（没登录 / 令牌过期、要家长同意、今天的时间用完了）——状态行下面给一个能解决的按钮
  function cloudErr(c, m) {
    const A = ACC(); if (!A) return;
    if (m.code === 'auth') A.lost();
    else if (m.code === 'quota') A.noteQuota('talk');
    else if (m.code === 'consent') A.refresh();
    if (m.need === 'who') return;   // 换自己的账号：那一页是 who-ui.js 的，这里只写那句话
    if (m.code === 'quota' && young()) return;   // 18 岁以下、没确认成年的：只说时间用完了，不请他买
    const w = m.code === 'auth' ? 'signin' : m.code === 'consent' ? 'consent' : m.code === 'quota' ? 'quota' : '';
    if (!w || c.ready || c !== C || $('#tk-fix')) return;
    const s = $('#tk-status');
    // 时间用完了（quota）的按钮：孩子模式是小小的「🔒 家长」，青少年 / 成人是「⏱️ 加时」（account.js 的 quotaFixLabel；老的没有就是「会员」）
    const label = w === 'quota' && A.quotaFixLabel ? G.esc(A.quotaFixLabel()) : hx(w === 'signin' ? 'ac.btn.signin' : w === 'consent' ? 'ac.btn.consent' : 'ac.btn.member');
    if (s) s.insertAdjacentHTML('afterend', '<div class="tk-fix" id="tk-fix"><button class="btn small ' + (w === 'quota' && G.kidMode && G.kidMode() ? 'ghost' : 'sun') + '" data-act="talk_fix" data-w="' + w + '">' + label + '</button></div>');
  }
  // 云端模式：今天的聊天时间用完了（聊到时间到、或者一开始就没时间了；当天的和 AI 加时包都没了）——评语页 / 空页上的那一块（account.js 的 outBlock：
  // 孩子只有一句温和的话 +「🔒 家长」，青少年 / 成人 +「⏱️ 加时」）。said：页面上已经写了「今天的聊天时间用完了」
  function outLine(c, left, said) {
    if (!cloudOn()) return '';
    const out = (c.limitHit && c.cloudWhy === 'daily') || c.errWhy === 'daily' || (left != null && ACC() && left < ACC().MIN_START);
    if (!out) return '';
    if (ACC() && ACC().outBlock) return ACC().outBlock(!!said);
    return '<p class="tk-out">' + hx('ac.t.out') + '</p><div class="tk-btns"><button class="btn sun small" data-act="ac_member">' + hx('ac.btn.member') + '</button></div>';
  }
  // 云端模式的错误码（API.md §8）→ 这边的原因：quota 和中转服务的 daily 一样算「今天的聊天时间用完了」（学习锁照 chatDaily 办）
  const CLOUD_WHY = { quota: 'daily', auth: 'signin', consent: 'consent', rate: 'busy', provider: 'busy', conflict: 'busy', unavailable: 'busy', timeout: 'network', server: 'busy', bad_request: 'network', too_large: 'network' };
  function noteErr(c, m) {
    const cw = cloudOn() && !m.why && m.need === 'who' ? 'who' : cloudOn() && !m.why ? CLOUD_WHY[m.code] || '' : '';
    if (cw && cw !== 'daily') LASTERR = { why: cw, where: 'chat', at: Date.now() };
    const why = m.why || cw || (m.code === 'daily' ? 'daily' : m.code === 'code' ? 'code' : m.code === 'busy' ? 'busy' : noteAi('chat', m.zh));
    const L = G.dayLog();
    if (m.code === 'daily' || cw === 'daily') L.chatDaily = 1;   // 今天的聊天时长用完了
    if (!c.ready) L.chatErr = why;
    G.save();
    return why;
  }

  // ---------- 聊完：存记录、给星星金币、记住小事；评价晚到了再补 ----------
  // raw = 服务器 / 原生给的评价（已经按 talk-core 的 judge 判过，本机按实时打勾再判一次）；how = eval / timeout / lost
  function finishWith(c, raw, sec, left, how) {
    if (c.done && (!raw || !c.rec || (c.rec.eval && c.rec.eval.ai))) return;   // 已经存过：晚到的空评价不用管
    clearTimeout(c.evalTimer);
    if (!c.turns.some(t => t.who === 'you')) {   // 一句都没说（时间到 / 断开）：不存记录
      c.done = c.ended = true;
      if (c.upErr && navigator.onLine !== false) failDay(c);
      if (c === C) showEmpty(c, left);
      return;
    }
    const first = !c.rec, r = settle(c, raw, sec, how);
    c.done = c.ended = true;
    if (cloudOn() && ACC() && how === 'eval') ACC().refresh();
    if (c !== C) {   // 聊天界面已经关了：在后台存好，弹一句
      if (r.newGoal) G.toast(tx('tk.toast.goal', { name: c.npc.name }) + (r.coins ? tx('tk.coins', { n: r.coins }) : ''));
      try { c.ws && c.ws.close(); } catch (e) {}
      if (G.renderHome && !$('#home').hidden) G.renderHome();
      result(c);
      return;
    }
    if (!first && how === 'eval') try { c.ws && c.ws.close(); } catch (e) {}
    showEval(c, r, left);
  }
  function settle(c, raw, sec, how) {
    const core = Core(), T = state(), npc = c.npc, L = G.dayLog();
    const ev = c.lang || c.w ? judgeOf(c.goal, c.turns, raw, c.ticks, c.level, c.w) : core.judge(c.goal, c.turns, raw, c.ticks, c.level);   // 别的课：数句子按这门语言的规则
    if (ev && npc.scene) sceneJudge(c, ev);
    let rec = c.rec, coins = 0, newGoal = false;
    if (!rec) {
      rec = c.rec = {
        t: c.t0, npc: npc.id, nm: npc.id === 'dyn' ? npc.name : undefined, nz: npc.id === 'dyn' && npc.zh && npc.zh !== npc.name ? npc.zh : undefined, q: npc.quest || undefined, g: c.goal.i,
        turns: c.turns.slice(0, 40).map(t => t.typed ? { who: t.who, text: t.text, typed: 1 } : { who: t.who, text: t.text }),
        eval: null, sec: sec != null ? sec : Math.round((Date.now() - c.t0) / 1000), voice: c.lang ? voiceCnt(c.turns, c.level) : core.voiceLines(c.turns, c.level),
      };
      if (c.w) rec.w = c.w;   // 13 岁以上：哪一档的人聊的（没写 = 孩子的）
      if (npc.scene) { rec.sc = npc.scene; if (c.picks) rec.picks = c.picks; }
      if (how !== 'eval') rec.late = how;   // 老师没来得及评价（timeout 超时 / lost 断开）
      if (c.say && c.say.shown) rec.say = 1;   // 这段聊天开着「照着说」（句数、打勾、星星的规矩不变，只是记一下）
      // 成绩单（2026-12-21）：用上的词卡（used）、其中第一次用上的（nw）；上完课去用一用 / 今天的话题记一下是哪种（kind）
      rec.used = usedWords(c); rec.nw = noteUsed(c, rec.used); rec.wn = (npc.words || []).length;
      if (npc.kind) rec.kind = npc.kind;
      T.log.unshift(rec); trimLog(T);
      L.chats = (L.chats || 0) + 1;
      L.chatSec = (L.chatSec || 0) + (rec.sec | 0);   // 家长页「这一周聊了几分钟」
      if (npc.id !== 'dyn') T.n[c.mk] = (T.n[c.mk] || 0) + 1;   // 下次换一个目标（地图上的人只有一个目标，不用数）
    }
    // 13 岁以上：手机上不留「说到难过、有危险」的标记（评语里那两格也不存）；他自己当场照样看得到那句 💛
    if (ev) { rec.eval = c.w ? Object.assign({}, ev, { concern: false, concernWhy: '' }) : ev; delete rec.late; if (!ev.ai) rec.late = how; }
    // 安全标记：模型说的，或者本机查到的
    if (!c.w && ((ev && ev.concern) || core.worried(c.turns)) && !rec.concern) {
      rec.concern = 1; rec.why = (ev && ev.concernWhy) || '';   // 模型没说是哪句（本机查到的）：空着，显示时用字表那句（whyOf）
      L.concern = (L.concern || 0) + 1;
    }
    if (ev && ev.done && !rec.goal) {
      rec.goal = 1; newGoal = true; L.chatGoals = (L.chatGoals || 0) + 1;
      const key = (npc.scene ? c.mk : npc.id === 'dyn' ? 'p-' + npc.name : npc.id) + ':' + G.dayStr();   // 地图上的人按名字算，每人每天一次金币
      if (!T.days[key]) { T.days[key] = 1; coins = 10 + 5 * ev.stars; G.S.coins += coins; rec.coins = coins; }
      if (G.qProg) G.qProg('talk', 1);   // 每日任务「和岛民聊天，完成 1 个目标」
    }
    // 今天的话题：这一天第一次聊完（用语音说满 TOPIC.lines 句，或者完成了目标）给固定的 TOPIC.coins 金币，一天一次，不随机
    const tp = T.topic;
    if (npc.kind === 'topic' && tp && tp.d === G.dayStr() && !tp.paid && ((rec.voice | 0) >= TOPIC.lines || (ev && ev.done))) {
      tp.paid = 1; rec.tc = TOPIC.coins; G.S.coins += TOPIC.coins;
    }
    if (ev && npc.id !== 'dyn') T.done[npc.id] = Math.max(T.done[npc.id] || 0, ev.stars);
    if (ev && ev.ai && !rec.taught) {
      rec.taught = 1;
      // 老师给的「更好的说法」进每日复习（第三个参数是孩子的原话，复习时可以显示「你原来说的」）。
      // 第二个参数存成这句的中文意思：评语是按别的界面语言写的，解释就不是中文，不存
      // 别的课：西语、中文照样进（复习时按这门语言的规则打分）；日语一句一句看——读音表认得全的才进（tipToRev），认不全的只在评语里显示
      if (G.revAddFree && !c.helped) ev.tips.forEach(t => { if (!c.lang || tipToRev(t.better)) G.revAddFree(t.better, c.ui === 'zh' ? t.zh : '', t.said); });
      if (!npc.scene && !c.helped && memOk()) remember(c.mk, ev, c.w);
    }
    if (npc.scene && window.EchoScenes && EchoScenes.keep) try { EchoScenes.keep({ scene: npc.scene, rec, ev, turns: c.turns, bad: !!(ev && ev.concern) || core.worried(c.turns, c.w) }); } catch (e) { console.error(e); }
    // 连上过、服务器真出错，又没拿到老师的评价：今天的聊天这一项免了（没网、一开始就没连上的不算）
    if (!(ev && ev.ai) && c.upErr && navigator.onLine !== false) failDay(c);
    for (const k of Object.keys(T.days)) if (!k.endsWith(G.dayStr())) delete T.days[k];
    G.save(); if (G.renderTop) G.renderTop();
    return { ev, coins: coins || (newGoal ? 0 : rec.coins || 0), newGoal, rec };
  }
  // 最近 30 段；有安全标记、家长还没看过的多留着（最多再留 10 段）。
  // 再按字数封顶（LOG_CHARS）：一段最多 40 句、一句最长几百字，40 段最坏能到四五十万字，整份存档每存一次都要带着它。
  // 超了就从最早的删起；最近 10 段、家长还没看过的安全标记不删
  const LOG_CHARS = 150000;
  function trimLog(T) {
    T.log = T.log.slice(0, 30).concat(T.log.slice(30).filter(r => r.concern && !r.seen).slice(0, 10));
    const len = T.log.map(r => JSON.stringify(r).length);
    let n = len.reduce((a, b) => a + b, 0);
    for (let i = T.log.length - 1; i >= 10 && n > LOG_CHARS; i--) {
      if (T.log[i].concern && !T.log[i].seen) continue;
      n -= len[i]; T.log.splice(i, 1);
    }
  }
  // 岛民记住这次聊到的游戏里的小事（只存在这台手机里）和老师改过的一句，下次开场提起
  function remember(mk0, ev, w) {
    const mk = memK(mk0, w), T = state(), core = Core(), old = T.mem[mk] || {}, seen = new Set();
    const facts = (ev.memory || []).concat(old.facts || []).filter(x => { const k = String(x).toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
    const mo = { facts, better: ev.tips && ev.tips[0] ? ev.tips[0].better : '' }, m = w ? core.memOf(mo, '', w) : core.memOf(mo);   // 13 岁以上：单位、健康、钱、家里人这些再过一道，不记
    if (!m) { delete T.mem[mk]; return; }
    T.mem[mk] = { facts: m.facts, better: m.better, t: Date.now() };
    const ks = Object.keys(T.mem);
    if (ks.length > 40) ks.sort((a, b) => (T.mem[a].t || 0) - (T.mem[b].t || 0)).slice(0, ks.length - 40).forEach(k => delete T.mem[k]);
  }

  function evalBtns(c, left) {
    if (c.npc.scene && window.EchoScenes && EchoScenes.endBtns) return EchoScenes.endBtns({ scene: c.npc.scene, all: !!(c.rec && c.rec.eval && c.rec.eval.stars === 3), out: !!outLine(c, left) || c.errWhy === 'daily' });
    // 大地图上的委托：完成了回去领奖励；没完成可以马上再试一次，也可以以后再说（委托一直留着）
    if (c.npc.quest) {
      if (c.errWhy === 'quest') return '<div class="tk-btns"><button class="btn" data-act="talk_close">' + hx('tk.btn.back') + '</button></div>';   // 服务器不认得这条：再试也没用
      return c.rec && c.rec.goal ? '<div class="tk-btns"><button class="btn" data-act="talk_close">' + hx('tk.btn.reward') + '</button></div>'
        : '<div class="tk-btns"><button class="btn" data-act="talk_again" data-npc="dyn">' + hx('tk.btn.retry') + '</button><button class="btn ghost" data-act="talk_close">' + hx('w.q.later') + '</button></div>';
    }
    // 刚开始学的人：第一个小镇的小课学完了、也聊过一次了，还没去过冒险——最大的按钮带他去（game.js 的 advNext；学习锁没开、冒险时间不让的时候没有）
    if (c.rec && G.advNext && G.advNext()) {
      return '<div class="tk-btns adv"><small>' + hx('tk.adv.p') + '</small><button class="btn sun" data-act="talk_adv">' + hx('tk.adv.go') + '</button><button class="btn ghost" data-act="talk_again" data-npc="' + c.npc.id + '">' + hx('tk.btn.again') + '</button><button class="btn ghost" data-act="talk_close">' + hx('tk.btn.back') + '</button></div>';
    }
    return '<div class="tk-btns"><button class="btn" data-act="talk_again" data-npc="' + c.npc.id + '">' + hx('tk.btn.again') + '</button><button class="btn ghost" data-act="talk_close">' + hx('tk.btn.back') + '</button></div>';
  }
  // 聊完的成绩单（2026-12-21，任务单 B3）：这次用语音说了几句、用上了哪几张词卡（第一次用上的另写一行）。
  // 照实写：数就是存进记录里的那几个（rec.voice、rec.used、rec.nw），一个都没有就写没有。
  // 「可以更好的音」：聊天没有发音点评（评语里的「更好的说法」是句子，不是音），所以不写
  function cardHTML(rec) {
    if (!rec) return '';
    const v = rec.voice | 0, used = rec.used || [], nw = rec.nw || [], sep = tx('tk.rc.sep');
    return '<div class="tk-rc" id="tk-rc"><b>' + hx('tk.rc.h') + '</b><ul>' +
      '<li>' + (v ? hx('tk.rc.said', { n: v }) : hx('tk.rc.said0')) + '</li>' +
      (used.length ? '<li>' + hx('tk.rc.used', { w: used.join(sep) }) + '</li>' : rec.wn ? '<li>' + hx('tk.rc.none') + '</li>' : '') +
      // 第一次用上的：全是第一次就写一句「都是第一次用上」，不把同样的词再列一遍
      (nw.length && nw.length === used.length ? '<li>' + hx('tk.rc.newall') + '</li>' : nw.length ? '<li>' + hx('tk.rc.new', { w: nw.join(sep) }) + '</li>' : '') + '</ul></div>';
  }
  // 今天的话题那段聊天：拿到奖励了写一句；还没拿到（说得不够）写差什么
  function topicLine(c, rec) {
    if (!c || c.npc.kind !== 'topic' || !rec) return '';
    if (rec.tc) return '<p class="tk-coin">' + hx('tk.r.topic', { n: rec.tc }) + '</p>';
    const tp = state().topic;
    return tp && tp.d === G.dayStr() && !tp.paid ? '<p class="tk-note">' + hx('tk.r.topic.not', { n: TOPIC.lines }) + '</p>' : '';
  }
  function gateLine() { try { return G.gate && G.gate().on && G.gate().open ? '<p class="tk-coin">' + hx('tk.gate.open') + '</p>' : ''; } catch (e) { return ''; } }
  function progLine() { const t = today(); return '<p class="tk-prog' + (t.voiceLines >= NEED ? ' ok' : '') + '">' + G.esc(progText(t)) + '</p>'; }
  // 一句都没说就结束了（连不上 / 时间到）
  function showEmpty(c, left) {
    const esc = G.esc, box = $('#tk-ov .tk-box'); if (!box) return;
    const why = c.err ? c.errWhy || errWhy(c.err) : '', raw = c.err ? String(c.err).replace(/\s*[（(]?direct:[）)]?/g, '').trim() : '';
    box.innerHTML = '<div class="tk-eval"><img src="' + face(c.npc) + '" alt="">' +
      (why === 'daily' ? '<b>' + hx('tk.e.daily.h') + '</b><p>' + esc(kidErr(why)) + '</p>'
        : why === 'shut' ? '<b>' + hx('tk.intro.h') + '</b><p>' + esc(c.err) + '</p>'
        : why === 'quest' ? '<b>' + hx('tk.e.quest.h') + '</b><p>' + esc(kidErr(why)) + '</p>'
        : c.err ? '<b>' + hx('tk.e.fail.h') + '</b><p>' + esc(kidErr(why)) + '</p>' + (raw && raw !== kidErr(why) ? '<p class="tk-raw">' + hx('tk.e.raw', { raw }) + '</p>' : '')
        : '<b>' + hx('tk.e.quiet.h') + '</b><p>' + hx('tk.e.quiet.p') + '</p>') +
      (why === 'shut' ? '' : progLine()) + (left != null ? '<p class="tk-time">' + hx('tk.left', { n: Math.floor(left / 60) }) + '</p>' : '') + outLine(c, left, why === 'daily') + (why === 'shut' ? '<div class="tk-btns"><button class="btn" data-act="talk_close">' + hx('tk.btn.back') + '</button></div>' : evalBtns(c, left)) + '</div>';
  }
  function showEval(c, r, left) {
    const esc = G.esc, ev = r.ev, rec = r.rec, box = $('#tk-ov .tk-box'); if (!box) return;
    const steps = c.goal.steps, typed = c.turns.some(t => t.who === 'you' && t.typed), voice = rec.voice;
    const coins = r.coins;
    if (ev && c.npc.scene && window.EchoScenes && EchoScenes.endHTML) {   // 生活情景：办成了哪几件、他说的那句、下次试一样（talk-scenes-ui.js）
      box.innerHTML = '<div class="tk-eval sit-end" id="tk-rc"><img class="all" src="' + face(c.npc) + '" alt="">' + EchoScenes.endHTML({ scene: c.npc.scene, rec, ev, turns: c.turns, steps: steps.map((s, k) => ({ txt: stepTxt(s, k), en: s.en })), bad: ev.concern }) +
        '<div class="all">' + (ev.concern ? '<p class="tk-note">' + hx('tk.r.concern') + '</p>' : '') + (ev.ai ? '' : '<p class="tk-note">' + hx('tk.r.noai') + '</p>') + (coins ? '<p class="tk-coin">' + hx('tk.r.coins', { n: coins }) + '</p>' : '') +
        '<p class="tk-time">' + hx('tk.time', { n: rec.sec }) + (left != null ? ' · ' + hx('tk.left', { n: Math.floor(left / 60) }) : '') + '</p>' + (ev.ai ? '<p class="tk-ai-line">' + hx('tk.r.ai') + (cloudOn() && !shutWhy('report') ? ' <button class="link tk-rep-eval" data-act="talk_report_eval">' + hx('ac.t.report.eval') + '</button>' : '') + '</p>' : '') + outLine(c, left) + '</div>' + evalBtns(c, left) + '</div>';
      if (ev.stars === 3 && r.newGoal && G.confetti) G.confetti(80);
      return;
    }
    // 小步骤：中文界面照旧；别的界面语言没有步骤说明的（「第 n 步」）后面带上示范句
    const stepR = (s, k) => esc(stepTxt(s, k)) + (!zhUi() && !s.task && s.en ? ' <small>' + egHTML(s.en) + '</small>' : '');
    // 「更好的说法」哪几句明天进每日复习（别的课一句一句看，tipToRev；英语课都进）：都进 / 都不进 / 只有一部分进，标题各一句
    const inRev = ev ? ev.tips.map(t => !c.lang || tipToRev(t.better)) : [];
    const tipsKey = inRev.every(Boolean) ? 'tk.r.tips' : inRev.some(Boolean) ? 'tk.r.tips.some' : 'tk.r.tips.only';
    let body;
    if (ev) {
      body = '<div class="tk-stars">' + '★'.repeat(ev.stars) + '<i>' + '★'.repeat(3 - ev.stars) + '</i></div>' +
        '<b>' + hx(ev.done ? (ev.stars === 3 ? 'tk.r.all' : 'tk.r.most') : voice < 3 ? 'tk.r.speak' : 'tk.r.near') + '</b>' +
        (voice < 3 ? '<p class="tk-note">' + hx('tk.r.few', { typed: typed ? tx('tk.r.typed') : '' }) + '</p>' : '') +
        (steps.length ? '<ul class="tk-steps-r">' + steps.map((s, k) => '<li>' + (ev.steps[k] ? '✅ ' : '⬜ ') + stepR(s, k) + '</li>').join('') + '</ul>' : '') +
        (ev.praise ? '<p>' + esc(ev.praise) + '</p>' : '') +
        (ev.ai ? '<p class="tk-ai-line">' + hx('tk.r.ai') + '</p>' : '') +
        (!ev.ai ? '<p class="tk-note">' + hx('tk.r.noai') + '</p>' : '') +
        (ev.tips.length ? '<div class="tk-tips"><b>' + hx(tipsKey) + '</b>' + ev.tips.map((t, k) => '<div><s>' + esc(t.said) + '</s><br>→ <b>' + esc(t.better) + '</b>' + (tipsKey === 'tk.r.tips.some' && inRev[k] ? ' 📅' : '') + '<small>' + esc(t.zh) + '</small></div>').join('') + '</div>' : '') +
        (coins ? '<p class="tk-coin">' + hx('tk.r.coins', { n: coins }) + '</p>' : '') + topicLine(c, rec) +
        (c.npc.quest ? '<p class="tk-coin">' + (ev.done ? hx('tk.r.q.done', { name: c.npc.name }) : hx('tk.r.q.not')) + '</p>' : '');
    } else {
      body = '<b>' + hx('tk.r.late.h') + '</b><p>' + hx('tk.r.late.p') + '</p>';
    }
    if (ev && ev.concern) body += '<p class="tk-note">' + hx('tk.r.concern') + '</p>';
    if (!ev) body += topicLine(c, rec);
    body += cardHTML(rec);
    box.innerHTML = '<div class="tk-eval"><img src="' + face(c.npc) + '" alt="">' + body + progLine() + gateLine() +
      '<p class="tk-time">' + hx('tk.time', { n: rec.sec }) + (left != null ? ' · ' + hx('tk.left', { n: Math.floor(left / 60) }) : '') + '</p>' + outLine(c, left) + evalBtns(c) +
      // 云端模式：评语也是 AI 写的，能举报
      (cloudOn() && !shutWhy('report') && ev && ev.ai ? '<button class="link tk-rep-eval" data-act="talk_report_eval">' + hx('ac.t.report.eval') + '</button>' : '') + '</div>';
    if (ev && ev.done && r.newGoal && G.confetti) G.confetti(80);
  }

  // ---------- 安卓 APK 直连：原生 WebSocket（带密钥）⇄ 阿里云；对外装成和中转服务一样的 WebSocket，聊天界面不用改 ----------
  const NWS = {}; let nid = 0;
  window.__echoNative = (id, type, data) => { const h = NWS[id]; if (h) h(type, data); };
  // 和中转服务的默认值一样：每天 30 分钟、每段 8 分钟。销售版每天 15 分钟（AI 费用是家长自己付的，评估建议每天 10–15 分钟）
  const DAILY_SEC = (window.DEX && DEX.sales ? 15 : 30) * 60, SESSION_SEC = 8 * 60;
  function usage(add) {
    const day = G.dayStr(); let U = {};
    try { U = JSON.parse(LS('echo-talk-usage') || '{}'); } catch (e) {}
    for (const k of Object.keys(U)) if (k !== day) delete U[k];
    if (add) { U[day] = (U[day] || 0) + add; LS('echo-talk-usage', JSON.stringify(U)); }
    return U[day] || 0;
  }
  function directSocket(npcIn, player, gi, mem, level, ui, who) {
    const C = window.TalkCore, N = window.EchoNative, id = ++nid;
    const sock = { readyState: 0, onmessage: null, onerror: null, onclose: null };
    const toGame = m => { if (sock.onmessage) sock.onmessage({ data: JSON.stringify(m) }); };
    const shut = () => { if (sock.readyState === 3) return; sock.readyState = 3; delete NWS[id]; if (sock.onclose) sock.onclose(); };
    // 情景：直连的时候数在手机上挑，规矩和服务器一样（能不能看先问过了）
    const picks = npcIn.scene ? TALK_SCENES.pick(npcIn.scene, Math.random, npcIn.last) : null;
    const npc = npcIn.scene ? sceneBase(npcIn, picks) : npcIn.quest ? C.questNpc(window.QUESTS && QUESTS.byId[npcIn.quest]) : npcIn.desc ? C.personNpc(npcIn.desc) : npcIn;
    const left = DAILY_SEC - usage();
    if (!npc || left < 20) { setTimeout(() => { toGame({ type: 'error', code: 'daily', zh: tx(npc ? 'tk.err.daily' : 'tk.err.nonpc') }); shut(); }, 0); sock.send = () => {}; sock.close = shut; return sock; }
    const S = C.session({
      npc, player: String(player).replace(/[^\p{L}\p{N} ]/gu, '').slice(0, 16), limitSec: Math.min(SESSION_SEC, left), leftSec: left, goal: gi, memory: mem, level, ui, who, picks,
      up: m => { try { N.wsSend(id, JSON.stringify(m)); } catch (e) {} },
      out: toGame,
      evaluate: (n, turns, o) => new Promise(res => {
        const body = C.evalBody(n, turns, o); if (!body) return res(null);
        const pid = ++nid, tm = setTimeout(() => { delete NWS[pid]; res(null); }, CFG.httpWait);
        NWS[pid] = (type, data) => { clearTimeout(tm); delete NWS[pid]; let ev = null; try { if (type === 'ok') { const j = JSON.parse(data); textUse(j); ev = C.parseEval(j, o && o.ui); } else noteAi('eval', data); } catch (e) {} res(ev); };
        try { N.post(pid, C.EVAL_URL, JSON.stringify(body)); } catch (e) { clearTimeout(tm); res(null); }
      }),
      onEnd: ({ sec }) => { usage(sec); try { N.wsClose(id); } catch (e) {} setTimeout(shut, 300); },
    });
    NWS[id] = (type, data) => {
      if (type === 'open') { sock.readyState = 1; S.start(); }
      else if (type === 'message') { let m; try { m = JSON.parse(data); } catch (e) { return; } S.fromUp(m); }
      else if (type === 'closed') S.upClosed();
      else if (type === 'error') { noteAi('chat', data); if (sock.readyState === 0 && sock.onerror) sock.onerror({}); S.upClosed(tx('tk.err.up', { msg: String(data || '').slice(0, 60) })); }
    };
    sock.send = str => { let m; try { m = JSON.parse(str); } catch (e) { return; } S.fromGame(m); };
    sock.close = () => { if (!S.closed) S.finish(); else shut(); };
    try { N.wsOpen(id, C.REALTIME_URL + '?model=' + encodeURIComponent(C.MODEL)); } catch (e) { setTimeout(() => NWS[id] && NWS[id]('error', e.message), 0); }
    return sock;
  }

  // 原生桥的 HTTPS（带密钥）：→ Promise<{ ok, text }>
  function nativePost(url, body, ms) {
    if (held()) return Promise.resolve({ ok: false, text: 'held' });
    return new Promise(res => {
      const pid = ++nid, tm = setTimeout(() => { delete NWS[pid]; res({ ok: false, text: 'timeout' }); }, ms || CFG.httpWait);
      NWS[pid] = (type, data) => { clearTimeout(tm); delete NWS[pid]; res({ ok: type === 'ok', text: data || '' }); };
      try { window.EchoNative.post(pid, url, body); } catch (e) { clearTimeout(tm); delete NWS[pid]; res({ ok: false, text: e.message }); }
    });
  }

  // ---------- 跟读打分：APK 的 WebView 没有浏览器语音识别 → 录一句话，交给阿里云识别成文字（game.js 再按原来的办法打分） ----------
  // 说完停顿 1 秒多自动结束；5 秒都没出声就算没说；最长 8 秒
  const SR = { stop: null };
  function wavBytes(chunks, len, rate) {
    const x = pcm16(glue(chunks, len), rate, { pos: 0 }), n = x.length, b = new DataView(new ArrayBuffer(44 + n * 2));
    const str = (p, t) => { for (let i = 0; i < t.length; i++) b.setUint8(p + i, t.charCodeAt(i)); };
    str(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
    b.setUint32(24, 16000, true); b.setUint32(28, 32000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); str(36, 'data'); b.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) b.setInt16(44 + i * 2, x[i], true);
    return new Uint8Array(b.buffer);
  }
  const wav16 = (chunks, len, rate) => u8b64(wavBytes(chunks, len, rate));
  // 网页版：中转服务（server/relay.js 的 /asr、/tip、/zh、/steps）替 APK 的原生桥去连阿里云
  const relayHttp = () => { const u = relayUrl(); return u && u !== 'direct:' ? u.replace(/^ws/, 'http') : ''; };
  const cloudSR = () => direct() || (!!relayHttp() && !shutWhy('asr'));
  // 哪条路是哪一样（shutWhy 的名字）
  const PATH_FN = { '/asr': 'asr', '/tip': 'tip', '/tts': 'tts', '/zh': 'zh', '/steps': 'steps', '/place': 'place', '/gen': 'gen' };
  async function relayPost(path, body, ms) {
    if (held()) return { ok: false, status: 0, text: 'held' };
    // 云端模式：同样的路径和请求体（/v1/asr、/tip、/tts、/zh、/steps、/place），带登录令牌；没登录不发出去，直接回 401（API.md §8）
    const fn = PATH_FN[path] || 'talk';
    if (shutWhy(fn)) return { ok: false, status: 0, text: '{"why":"closed"}' };   // 这里没开：一个请求都不发
    body = Object.assign({}, body, whoB());   // 是谁、哪国的 App Store：只有公开版带（家庭版的请求和以前一字不差）
    if (cloudOn()) {
      if (!ACC()) return { ok: false, status: 0, text: 'no account module' };
      const r = await ACC().post(path, body, ms || CFG.httpWait);
      if (r && r.status === 403 && CLOSED.test(r.text)) shutSeen(fn, r.text);
      return r;
    }
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), ms || CFG.httpWait);
    try {
      const code = LS('echo-talk-code');
      const r = await fetch(relayHttp() + path + (code ? '?code=' + encodeURIComponent(code) : ''), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
      return { ok: r.ok, status: r.status, text: await r.text() };
    } catch (e) { return { ok: false, status: 0, text: e.message }; } finally { clearTimeout(tm); }
  }
  // AI 点评：目标句子 + 识别出来的话 → 一句话（按界面语言写），指出最主要的差别、怎么读对。提示词在 talk-core 的 tipBody（中转服务用同一份）
  const TIPS = {};
  async function aiTip(target, heard) {
    if (shutWhy('tip')) return '';
    // iPhone 的本机识别不联网、不用登录也能打分：没网、云端模式没登录时点评就不要了（不白发一个请求、不挂「没网」的红条）
    if ((typeof navigator !== 'undefined' && navigator.onLine === false) || (cloudOn() && !(ACC() && ACC().signed()))) return '';
    const ui = uiNow(), w = g13(), k = (w ? w + '|' : '') + ui + '|' + target + '|' + heard, core = Core();
    if (TIPS[k] !== undefined) return TIPS[k];
    // 别的课（TALK.md 第二轮）：服务器会用这门语言写点评才问（tipOk；game.js 的 aiTip 也先问过），请求里多带一个 lang——
    // 提示词由服务器按 talk-core 的 tipBody(target, heard, ui, lang) 拼。APK 直连在别的课里不走这里（tipOk 是 false）。英语课的请求一字不变
    const cl = CL();
    if (G && G.lang && !tipOk()) return '';
    const body = w ? core.tipBody(target, heard, ui, '', w) : core.tipBody(target, heard, ui);
    let tip = '';
    try {
      if (direct()) { const r = await nativePost('https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions', JSON.stringify(body), 10000); if (r.ok) { const j = JSON.parse(r.text); textUse(j); tip = j.choices[0].message.content; } else noteAi('tip', r.text); }
      else if (relayHttp()) {
        const r = await relayPost('/tip', { target, heard, ui: ui !== 'zh' ? ui : undefined, lang: cl || undefined }, 10000);
        if (r.ok) tip = JSON.parse(r.text).tip;
        // 别的课：服务器这时候才说不会用这门语言写点评（记着的是旧的）——不算 AI 出错，记下来以后不再问
        else if (cl && r.status === 400 && /unsupported_lang|"(?:error|field)"\s*:\s*"lang"/.test(r.text)) {
          if (cloudOn()) { try { if (ACC()) ACC().refresh(); } catch (e) { /* 账号模块出错 */ } }
          else relayLangsSet(relayHttp(), relayLangs(), { q: relayLangs('q'), t: relayLangs('t').filter(x => x !== cl) });
        }
        else noteAi('tip', 'HTTP ' + r.status + ' ' + r.text);
      }
    } catch (e) { tip = ''; }
    tip = core.tipText(tip, ui);
    TIPS[k] = tip;
    return tip;
  }
  // 能力检测的口语问答题（placement.js）：把题目、这道题的评分要点、听写出来的话交给文字模型，判 0 / 1 / 2（talk-core 的 placeBody）。
  // 和上面的点评走同一条路：APK 直连阿里云；网页版走中转服务的 /place——只发题目的 id，题目和评分要点由服务器从 placement-data.js 里查。
  // 判不了（没网、密钥、超时、回的不是分数）返回 null，由检测那边决定跳过口语（不拿自评顶）
  async function placeJudge(item, heard, lang) {
    if (!item || !heard || shutWhy('place')) return null;
    const core = Core();
    try {
      if (direct()) {
        const body = core.placeBody(item, heard, { lang }); if (!body) return null;
        const r = await nativePost(core.EVAL_URL, JSON.stringify(body), 12000);
        if (!r.ok) { noteAi('place', r.text); return null; }
        const j = JSON.parse(r.text); textUse(j);
        return core.parsePlace(j);
      }
      if (relayHttp()) {
        const r = await relayPost('/place', { id: item.id, lang: lang || 'en', heard: String(heard).slice(0, 500) }, 12000);
        if (!r.ok) { noteAi('place', 'HTTP ' + r.status + ' ' + r.text); return null; }
        const s = JSON.parse(r.text).score;
        return s === 0 || s === 1 || s === 2 ? { score: s } : null;
      }
    } catch (e) { /* 判不了 */ }
    return null;
  }
  // ---------- 为你出的题（game.js 的「为你出的题」，tools/course/ADAPT.md）：按要练的词，让文字模型现写几句新的练习句 ----------
  // 和上面的点评、检测判分走同一条路：APK 直连阿里云（talk-core 的 genBody）；网页版走中转服务的 /gen、云端模式走 /v1/gen——
  // 手机只发数据（在学哪门语言、界面语言、难度档、要练的词、学过的词），出题的要求由服务器按 talk-core 拼。
  // 不管从哪条路回来的，都再用 talk-core 的 genCheck 核对一遍（不是这门语言的、太长的、意思不对的不要）。
  // 出不了（没网、云端模式没登录、老服务器没有这条路、这门语言它不会、超时、回的不合规矩）→ null：game.js 改用课程里现成的题，不报错、不算 AI 出错
  const GEN = { off: {} };   // 这次打开 App 记着：哪个服务器的哪门语言出不了题（老服务器回 404、不会这门语言回 400）
  const genOk = () => { try { return !shutWhy('gen') && !!(Core() && Core().genBody) && !(typeof navigator !== 'undefined' && navigator.onLine === false) && (direct() || (!!relayHttp() && !(cloudOn() && !(ACC() && ACC().signed())))); } catch (e) { return false; } };
  async function genQuiz(raw) {
    const core = Core(), o = core && core.genIn ? core.genIn(g13() ? Object.assign({}, raw, { who: g13() }) : raw) : null;
    if (!o || !genOk()) return null;
    try {
      if (direct()) {
        const r = await nativePost(core.EVAL_URL, JSON.stringify(core.genBody(o)), 25000);
        if (!r.ok) return null;
        const j = JSON.parse(r.text); textUse(j);
        return core.parseGen(j, o);
      }
      const key = relayHttp() + '|' + o.lang;
      if (GEN.off[key]) return null;
      const r = await relayPost('/gen', o, 25000);
      if (!r.ok) { if (r.status === 404 || (r.status === 400 && /lang/.test(r.text))) GEN.off[key] = 1; return null; }
      return core.genCheck(JSON.parse(r.text), o);
    } catch (e) { return null; }
  }
  // ---------- 别的语言的课（es / ja / zh）的 AI 识别、合成：能不能带上这门语言（API.md §8 的 lang） ----------
  // 语言代码 ↔ 合成的 language_type（LANG.asr.cloud 'es' 和 LANG.tts.cloud 'Spanish' 两种写法都认）
  const SPL = { en: 'English', es: 'Spanish', ja: 'Japanese', zh: 'Chinese' };
  const splCode = v => Object.keys(SPL).find(c => c === v || SPL[c] === v) || '';
  // 云端模式：看服务器说它认哪些（GET /v1/me 的 speechLangs；老服务器没有这个字段 = 不认 → 口语题照旧「先跳过」、朗读用本机声音）；
  // APK 直连阿里云：直接带上语言；网页版的家庭中转服务：识别带上语言（老的中转服务不认，照旧当英语听——和以前一样），
  // 合成不走（不知道它认不认，老的会用英语的声音念别的语言），用本机声音
  function speechLang(v, kind) {
    const c = splCode(v);
    if (!c || shutWhy(kind === 'tts' ? 'tts' : 'asr')) return false;
    if (c === 'en') return true;
    if (cloudOn()) return !!(ACC() && ACC().speechLang && ACC().speechLang(c));
    if (direct()) return true;
    return kind !== 'tts';
  }
  // 朗读没有提前配音的句子：阿里云语音合成，返回音频地址（同一句话这次打开游戏里只合成一次）。
  // lang 默认英语（发出去的和以前一字不差）；别的语言的课给 LANG.tts.cloud（'Spanish' …），服务器不认就不发、回空（game.js 用本机声音）
  const TTSC = {};
  const TTS_V = { f: 'Cherry', m: 'Ethan' };   // APK 直连时别的语言的音色（和 cloud/ 的默认一样；上线前对着阿里云的音色表核对）
  async function cloudTTS(text, g, lang) {
    if (held() || shutWhy('tts')) return '';
    const code = splCode(lang) || 'en';
    lang = SPL[code];
    if (code !== 'en' && !speechLang(code, 'tts')) return '';
    const k = (g || 'f') + '|' + lang + '|' + text;
    if (TTSC[k]) return TTSC[k];
    let url = '';
    try {
      if (direct()) {
        const V = code === 'en' ? { f: 'Jennifer', m: 'Aiden' } : TTS_V;
        const body = { model: 'qwen3-tts-flash', input: { text: String(text).slice(0, 300), voice: g === 'm' ? V.m : V.f, language_type: lang } };
        const r = await nativePost('https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation', JSON.stringify(body), 6000);
        if (r.ok) url = JSON.parse(r.text).output.audio.url; else noteAi('tts', r.text);
      } else if (relayHttp()) {
        const r = await relayPost('/tts', code === 'en' ? { text, g } : { text, g, lang: code }, 6000);
        if (r.ok) url = JSON.parse(r.text).url; else noteAi('tts', 'HTTP ' + r.status + ' ' + r.text);
      }
    } catch (e) { url = ''; }
    url = String(url || '').replace(/^http:/, 'https:');
    if (url) TTSC[k] = url;
    return url;
  }
  // ---------- 家长首次设置向导的「测试」：密钥能不能用 ----------
  // 先把密钥存进原生（只存在这台手机里，网页拿不回来），再用它发一个最小的请求（qwen-plus，最多回 1 个 token，不到 0.01 元），看阿里云怎么说。
  // 返回 { ok, why, raw }：why = ok / format 不像密钥 / auth 密钥不对 / quota 欠费或额度用完 / inactive 服务或模型没开通 /
  // offline 没网 / busy 太忙 / network 别的连不上 / nonative 不在 APK 里；raw 是阿里云的原话（给家长看，里面没有密钥）。密钥本身不打印、不记日志
  async function keyTest(k) {
    k = String(k || '').trim();
    if (!window.EchoNative || typeof EchoNative.setKey !== 'function' || typeof EchoNative.post !== 'function') return { ok: false, why: 'nonative', raw: '' };
    if (!/^sk-[A-Za-z0-9_-]{16,}$/.test(k)) return { ok: false, why: 'format', raw: '' };
    try { EchoNative.setKey(k); } catch (e) { return { ok: false, why: 'nonative', raw: '' }; }
    if (navigator.onLine === false) return { ok: false, why: 'offline', raw: '' };
    const body = { model: Core().EVAL_MODEL, max_tokens: 1, temperature: 0, messages: [{ role: 'user', content: 'Hi' }] };
    const r = await nativePost(Core().EVAL_URL, JSON.stringify(body), 12000);
    if (r.ok) { try { textUse(JSON.parse(r.text)); } catch (e) {} LASTERR = null; return { ok: true, why: 'ok', raw: '' }; }
    const raw = String(r.text || '').split(k).join('…').slice(0, 200);
    if (/Unpurchased|NotActivated|not.?activated|not.?opened|Model\.AccessDenied|model_not_found|ModelNotFound|does not exist/i.test(raw)) return { ok: false, why: 'inactive', raw };
    return { ok: false, why: raw === 'timeout' ? 'network' : errWhy(raw), raw };
  }

  // ---------- 口语打分的识别：边说边送阿里云实时识别（qwen3-asr-flash-realtime） ----------
  // 以前：说完停 1.1 秒才算说完 → 整段上传 qwen3-asr-flash → 等结果，说完 2 秒多才出分。现在：
  // ① 一点话筒就开始录，同时连实时识别，连上之前录到的先存着再补发（开头不丢）；
  // ② 服务器边听边回文字（stash 是还没定下来的那截），孩子能看到自己说的话一个个冒出来；
  // ③ 调用方给 o.match(文字)（游戏里是「和答案对上 90 分以上」）：实时结果一对上就立刻结束，不用等停顿；
  //    对不上就等服务器判断说完（单词停顿 0.4 秒、句子 0.6 秒）。识别本身不知道答案（不带答案地听写），打分还是公正的；
  // ④ 实时识别连不上 / 断了：用录好的整段走原来的 qwen3-asr-flash。
  // 麦克风预热：说完不马上关，15 秒内再点话筒直接接着录（打开麦克风要零点几秒，孩子一点就说会丢开头）。
  // 返回 { text, err, how, why }：err 是 network / no-speech / not-allowed / audio-capture / aborted / busy / service-not-allowed；
  // why 是出错的细分原因（offline / auth / quota / busy / code / network；麦克风的是浏览器报的错误名，比如 NotAllowedError）
  const ASR_RT = 'qwen3-asr-flash-realtime';
  // last：最近一次收到麦克风声音的时刻（AudioWorklet 一直在送，不管有没有人在听）；at：这次打开的时刻；stale：预热着的麦克风不出声、重开过几次（这次打开 App）
  // ring：没人在听的时候最近 1 秒的声音（只在内存里，随到随扔）；ok：这次打开 App 开成功过；fails：连着几次开不起来
  // src：麦克风接进来的那一头。只连着、不留引用的话，有的浏览器会把它当垃圾收走，流还开着却没有声音了
  const LM = { stream: null, ctx: null, src: null, node: null, rate: 16000, sink: null, t: 0, last: 0, at: 0, stale: 0, lv: 0, ring: [], ok: false, cool: 0 };
  // 正在听的时候麦克风这一小块有多响（均方根，说话一般 0.03–0.1）：界面上的话筒跟着它动——一开口就有反应，不用等识别出字（2026-11-24 老板：「说话那里还是有点卡」）
  const rmsOf = d => { let x = 0; for (let i = 0; i < d.length; i++) x += d[i] * d[i]; return d.length ? Math.sqrt(x / d.length) : 0; };
  const micLevel = () => (LM.sink && performance.now() - LM.last < 250 ? LM.lv : 0);
  // 实时识别连着失败 3 次就先歇 1 分钟（直接整段识别），过了再试；一联上网马上再试。以前是这次打开游戏都不用了：地铁里断几秒网，后面一整天都慢
  const RTA = { fails: 0, at: 0 };
  window.addEventListener('online', () => { RTA.fails = 0; });
  // 等 p，最多 ms 毫秒；没等到、出错都是 null（iPhone 上 resume()、getUserMedia() 有时一直不回）
  const soon = (p, ms) => Promise.race([Promise.resolve(p).catch(() => null), new Promise(r => setTimeout(() => r(null), ms))]);
  // 有没有人在说话（网页自己量）：
  // · 「响」的线跟着房间走：平时 0.02（均方根）；安静的房间里小声说话的人也算，极安静时最低到 0.006（只管录音起止）；
  // · 桌子碰一下、点话筒的那一声不算开口：响够 0.1 秒（响的加、不响的减一半）才算（on 是开口的时刻，last 是最近一次响的时刻）；
  // · 吵的地方（底噪在原生的线 0.015 上下、又不到说话那么响）原生会一直说「在出声」：这里看声音比底噪高出多少，停了认得出来（noisy / still）
  let VMLAST = null;   // 最近一次听的那把尺子（试炼问「是不是风太大」时看它，见 noise()）
  function voiceMeter() {
    let run = 0, sum = 0, sec = 0, floor = null, lo = 0, low = Infinity, high = 0;
    const win = [], m = {
      on: null, last: 0, all: 0, say: 0,   // all：响的一共几秒；say：说话一共几秒（字和字中间 0.3 秒以内的空也算在说）
      thr: () => (floor == null ? 0.02 : Math.max(floor < .0015 ? .006 : .009, Math.min(.02, floor * 3))),
      noisy: () => floor != null && floor >= 0.012 && floor < 0.06, floor: () => floor,
      still: () => lo,   // 比底噪高不出多少，已经多少秒了
      add(rms, s, t) {
        // 刚开时还不知道底噪，先观察一个窗口。低电平几乎不变的风扇声不能算开口。
        low = Math.min(low, rms); high = Math.max(high, rms);
        const loud = rms >= m.thr() && (!m.noisy() || rms > floor * 1.25);
        run = Math.max(0, run + (loud ? s : -s / 2));
        if (loud) { const gap = m.last ? (t - m.last) / 1000 - s : 0; m.all += s; m.say += s + (gap > 0 && gap <= .3 ? gap : 0); m.last = t; }
        sum += rms * rms * s; sec += s;
        if (sec >= 0.1) {
          const v = Math.sqrt(sum / sec); sum = 0;
          if (floor == null && v >= .012 && v < .06 && high <= low * 1.15) { run = 0; m.all = m.say = 0; m.last = 0; }
          high = 0; low = Infinity;
          if (v > 3e-4) { win.push(v); if (win.length > 25) win.shift(); floor = Math.min.apply(null, win); }   // 刚开麦克风的那一小段全是 0，不算底噪
          lo = floor == null || v < floor * 1.8 ? lo + sec : 0; sec = 0;
        }
        if (m.on == null && run >= 0.1) m.on = t - run * 1000;
        return m.noisy() ? lo === 0 : loud;
      },
    };
    return (VMLAST = m);
  }
  // 真正开口的时间（game.js 的 addSec，今天的 saidS）：开过口才算，只算量到人声的那几秒
  const addSaid = m => { if (m && m.on != null && G && G.addSec) G.addSec('saidS', m.say); };
  // 聊天按住说的那一句：录好的声音量一遍（最多 30 秒）
  function saidIn(rec) { if (!rec) return; const keep = VMLAST, m = voiceMeter(); let t = 0; rec.chunks.forEach(d => { t += d.length / rec.rate * 1000; m.add(rmsOf(d), d.length / rec.rate, t); }); VMLAST = keep; addSaid(m); }
  // 麦克风这会儿还给不给声音（2026-11-22 老板的截图：对战里点话筒等了 5 秒「没听清」，角标 fed0 v:-——
  // 预热着的麦克风在 iPhone 上放过别的声音以后，流还「开着」，可一点声音都不送了）。最近 0.3 秒有声音进来就算；
  // 刚 resume 的要一会儿才来：最多再等 ms 毫秒
  async function lmFlowing(ms) {
    const tr = LM.stream && LM.stream.getAudioTracks ? LM.stream.getAudioTracks()[0] : null;
    if (!tr || tr.readyState !== 'live' || tr.muted) return false;
    const t0 = performance.now();
    if (t0 - LM.last < 300) return true;
    while (performance.now() - t0 < ms) { await new Promise(r => setTimeout(r, 30)); if (LM.last > t0) return true; }
    return false;
  }
  // 同一时间只开一次（复查 2026-11-22：听的时候的「不出声重开」和下一题点话筒撞在一起，会开出两个麦克风，后开好的把先开的那个顶掉、
  // 先开的没人关，或者把正在听的那一题的 sink 清掉）。开着的那一次没完，再来要的人拿同一个结果
  let lmP = null;
  function lmOpen() {
    if (lmP) return lmP;
    lmP = lmOpen1().finally(() => { lmP = null; });
    return lmP;
  }
  async function lmOpen1() {
    clearTimeout(LM.t);
    if (LM.stream && LM.stream.active && LM.ctx && LM.ctx.state !== 'closed') {
      // 本来就在跑的：声音每 8 毫秒来一次，0.3 秒没来就是不送了，只再等一小会儿（主线程刚忙完的话，积着的消息这时候会到）；
      // 刚叫醒（resume）的要一会儿才来，等久一点。2026-11-24 复查：以前一律再等 0.3 秒才重开，重开好的时候点话筒已经过去近半秒，
      // 一点就说的人头半秒的声音丢了（tests/speech.test.js 1b：识别结果先到了，声音一段都还没送过去）
      const was = LM.ctx.state === 'running';
      if (!was) await soon(LM.ctx.resume(), 400);
      if (await lmFlowing(was ? 60 : 300)) return LM;
      LM.stale++;   // 不出声了：关掉重开
    }
    lmShut();
    let stream = null, ctx;
    const drop = s => { try { s.getTracks().forEach(t => t.stop()); } catch (er) { /* 已经停了 */ } };
    try {
      // 已经给过权限的（不会再弹框）4 秒还开不起来就别等了：以前会一直停在「正在听」。晚到的那一份开好了马上关掉
      const ask = navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (micGranted()) {
        let late = false;
        const tm = new Promise(r => setTimeout(() => { late = true; r(null); }, 4000));
        ask.then(s => { if (late && s !== stream) drop(s); }, () => {});
        stream = await Promise.race([ask, tm]);
        if (!stream) return { err: 'audio-capture', why: 'timeout' };
      } else stream = await ask;
    } catch (e) {
      // 没给权限是一回事；麦克风正被电话 / 别的 App 占着、没有麦克风是另一回事（game.js 的提示不一样）
      const n = (e && e.name) || 'mic';
      return { err: /NotAllowed|Security|Permission/.test(n) ? 'not-allowed' : 'audio-capture', why: n };
    }
    let node, src;
    try {
      try { ctx = new AudioContext({ sampleRate: 16000 }); } catch (e) { ctx = new AudioContext(); }
      if (ctx.state !== 'running') { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); }   // 等完 getUserMedia，「刚点过」已经过期，有时开出来是停着的
      if (await soon(ctx.audioWorklet.addModule(workletUrl()).then(() => 1), 3000) !== 1) throw new Error('worklet');
      node = new AudioWorkletNode(ctx, 'tk-cap');
      src = ctx.createMediaStreamSource(stream); src.connect(node);
    } catch (e) { drop(stream); try { ctx && ctx.close(); } catch (er) {} return { err: 'audio-capture', why: (e && e.name) || 'audio' }; }
    node.port.onmessage = e => {
      const t = LM.last = performance.now();
      if (LM.sink) { LM.lv = rmsOf(e.data); LM.sink(e.data); return; }
      LM.ring.push({ t, d: e.data }); while (LM.ring.length && t - LM.ring[0].t > 1000) LM.ring.shift();
    };
    Object.assign(LM, { stream, ctx, src, node, rate: ctx.sampleRate, sink: null, at: performance.now(), ring: [], ok: true });
    return LM;
  }
  // 麦克风的权限已经给过了（这次打开 App 开成功过，或者原生说给过了）：再开不会弹框
  const micGranted = () => { if (LM.ok) return true; try { const N = window.EchoNative; return !!N && typeof N.micPermission === 'function' && N.micPermission() === 'granted'; } catch (e) { return false; } };
  // 接上收声音的那一头。预热着的麦克风一直在送声音：点话筒以后（since）、接上以前已经来了的先补进去——开头不丢；
  // 点以前的不要（那里面可能是题目的朗读）
  function lmTap(sink, since) { const r = LM.ring; LM.ring = []; LM.cool = 0; LM.sink = sink; r.forEach(x => { if (x.t >= since) sink(x.d); }); }
  // 正在听的时候麦克风不出声：多久没有新的声音了（从这次打开、或者最后一次收到声音算起）
  const lmQuiet = () => (LM.node ? performance.now() - Math.max(LM.last, LM.at) : 0);
  function lmRelease() { LM.sink = null; clearTimeout(LM.t); if (performance.now() < LM.cool) lmShut(); else LM.t = setTimeout(lmShut, 15000); }
  // 接下来不用说话了（一节课上完）：预热着的马上关；最后一句还在收尾的，收完就关，不再多开 15 秒
  function micOff() { LM.cool = performance.now() + 5000; if (!LM.sink) lmShut(); }
  function lmShut() {
    clearTimeout(LM.t); LM.sink = null; LM.ring = [];
    try { if (LM.node) LM.node.port.onmessage = null; } catch (e) {}
    try { if (LM.stream) LM.stream.getTracks().forEach(t => t.stop()); } catch (e) {}
    try { if (LM.ctx) LM.ctx.close(); } catch (e) {}
    LM.stream = LM.ctx = LM.src = LM.node = null;
  }
  // 切到后台：把口语题的麦克风关掉；正在和岛民聊天就「结束并评价」（家长定的：切后台和返回键一样）
  // 还没连上时不管：安卓第一次弹「允许用麦克风」的系统窗口时页面也会切到后台，那时不能把聊天关了
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !LM.sink) lmShut();
    if (document.hidden && C && !C.ending && !C.done && (C.ready || C.turns.some(t => t.who === 'you'))) end('hidden');
    if (!document.hidden) nspRefresh();   // iPhone：从「设置」里回来，本机识别的权限可能变了
  });
  // 实时识别的连接：APK 走原生桥（带密钥），网页版走中转服务的 /asr-rt
  // lang：别的语言的课（es / ja / zh）放进网址 ?lang=（服务器只认这个，API.md §8）；英语不给，网址和以前一样。APK 直连时语言在 session.update 里
  function asrSock(on, lang) {
    if (direct()) {
      const id = ++nid, N = window.EchoNative;
      NWS[id] = on;
      try { N.wsOpen(id, window.TalkCore.REALTIME_URL + '?model=' + ASR_RT); } catch (e) { setTimeout(() => on('error', e.message), 0); }
      return { send: s => { try { N.wsSend(id, s); } catch (e) {} }, close: () => { delete NWS[id]; try { N.wsClose(id); } catch (e) {} } };
    }
    const url = relayUrl(), code = cloudOn() ? '' : LS('echo-talk-code');
    if (!url || shutWhy('asr')) { setTimeout(() => on('error', url ? '{"why":"closed"}' : 'held'), 0); return { send() {}, close() {} }; }   // 没有地方可连（新教学里还没同意）、这里没开
    // 云端模式：没登录就不连（listenOnce 前面已经挡了，这里兜底）；连上先发 auth，再告诉调用方「连上了」（API.md §8 /v1/asr-rt）
    const current = sessionCheck(), tok = cloudOn() && ACC() ? ACC().token() : '';
    if (cloudOn() && !tok) { setTimeout(() => on('error', '{"error":"auth"}'), 0); return { send() {}, close() {} }; }
    let ws;
    const qs = [code ? 'code=' + encodeURIComponent(code) : '', lang && lang !== 'en' ? 'lang=' + encodeURIComponent(lang) : ''].concat(Object.entries(whoB()).map(([k, v]) => k + '=' + encodeURIComponent(v))).filter(Boolean).join('&');
    try { ws = new WebSocket(url + '/asr-rt' + (qs ? '?' + qs : '')); } catch (e) { setTimeout(() => on('error', e.message), 0); return { send() {}, close() {} }; }
    ws.onopen = () => { if (!current()) { ws.close(); return; } if (tok) try { ws.send(JSON.stringify({ type: 'auth', token: tok })); } catch (e) { /* 断了 */ } on('open'); };
    ws.onmessage = e => {
      if (!current()) { ws.close(); return; }
      // 云端模式：服务器自己的错误（没登录、额度用完……）和阿里云的事件走同一条连接：认出来交给 noteAi（listenOnce 的 fail 只看阿里云的 error）
      if (tok) { let m = null; try { m = JSON.parse(e.data); } catch (er) { /* 不是 JSON */ } if (m && m.type === 'error' && m.code && m.status) { if (m.code === 'auth' && ACC()) ACC().lost(); if (m.code === 'quota' && ACC()) ACC().noteQuota('asr'); if (m.why === 'closed' || m.code === 'closed') shutSeen('asr', e.data); on('error', JSON.stringify({ error: m.code })); return; } }
      on('message', e.data);
    };
    ws.onclose = () => on('closed'); ws.onerror = () => on('error', '');
    return { send: s => { if (ws.readyState === 1 && current()) ws.send(s); }, close: () => { try { ws.close(); } catch (e) {} } };
  }
  // 整段识别（原来的做法；实时识别不行时兜底）
  // lang：别的语言的课的识别语言（LANG.asr.cloud：es / ja / zh），英语不给（请求体和以前一样）。服务器（cloud/ 和新的中转服务）按它听；
  // 云端模式只在服务器的 speechLangs 里有这门语言时才走到这里（game.js 的 noCloud）
  async function wholeAsr(chunks, len, rate, lang) {
    const body = { model: 'qwen3-asr-flash', stream: false, asr_options: { language: lang || 'en', enable_itn: false },
      messages: [{ role: 'user', content: [{ type: 'input_audio', input_audio: { data: 'data:audio/wav;base64,' + wav16(chunks, len, rate) } }] }] };
    let text = '', r;
    if (direct()) {
      r = await nativePost('https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions', JSON.stringify(body), 12000);
      try { text = String(JSON.parse(r.text).choices[0].message.content || '').trim(); } catch (e) {}
    } else {
      r = await relayPost('/asr', Object.assign({ audio: body.messages[0].content[0].input_audio.data.split(',')[1] }, lang ? { lang } : null), 12000);
      try { text = String(JSON.parse(r.text).text || '').trim(); } catch (e) {}
      if (!r.ok) r.text = 'HTTP ' + r.status + ' ' + r.text;
      if (!r.ok && errWhy(r.text) === 'shut') return { text: '', err: 'nokey', why: 'shut' };   // 这里没开联网听写：和「云端用不了」一样走
    }
    return r.ok ? { text, err: text ? null : 'no-speech' } : { text: '', err: 'network', why: noteAi('asr', r.text) };
  }
  // ---------- iPhone：口语题先用手机自带的本机识别（2026-11-20 老板：「那个识别，还是太慢了，有时候还不准」） ----------
  // 原生 ios/App/Sources/LocalSpeech.swift（SFSpeechRecognizer，只在手机上识别）：不联网、不用登录、不算 AI 额度，边说边出字。
  // · 打分照样诚实：识别不知道答案（原生那边不设 contextualStrings），打分还是 game.js 的 scoreSpeech()。
  // · 什么时候算说完由这里定，不等苹果的「最终结果」：有字以后字停住不变 0.4 秒（单词）/ 0.6 秒（句子）/ 1.5 秒（说几句话），
  //   并且原生说人已经不出声了（voice 事件；一直「在出声」最多再等 1.2 秒，免得吵的地方停不下来）；对上答案（o.match）当场结束。
  // · 麦克风归网页（第二版，2026-11-20 晚）：和云端识别同一套 lmOpen 开麦克风，录到的声音换成 16kHz 16 位 PCM，每 0.1 秒一段用 speechFeed 送给原生；
  //   原生还没说「开好了」之前录到的先存着，一说好就补发。原生一点声音会话都不碰（第一版原生自己录音，在老板的 iPhone 上和网页那一层的声音互相打断，
  //   一点话筒就停在「请说……」）。麦克风的权限也是网页的（getUserMedia），被拒了和云端一样弹「去打开」。
  // · 不让学的人卡住：本机这一次没认出字，除了 ① 学的人自己点了停、② 真的没说话（网页没量到人声、原生也没说出声），
  //   一律同一次里接着走云端识别（录好的声音一起交过去，不用再说一遍）；云端用不了就按「没听清」回（有提示、算一次尝试）。
  //   原因记在 D.fell。「没有 / 不允许」（unavailable / denied / restricted）这次打开 App 记住，不再每题先试本机（回到前台再问一次原生，打开了就又用本机）；
  //   别的原因（原生出错、没认出字、开不起来、超时）连着两次也记住（off = 'fails'），2 分钟里不再试本机。
  // · 识别引擎自己出错（D.bad：原生报错、超时、开不起来）和「没认出字」是两回事：不是他没说好。云端用得了就同一次里走云端；
  //   用不了的，录好的声音直接交给本机再试一次（不用他再说一遍），还是出错 → err 'engine'：game.js 不算一次尝试、不叫人大声，换成听的题。
  // · 每次识别的计时（点了到开始听、第一个字、结束、最后一个字到结束）和本机那几样（送了几段声音、有没有人声）留在内存里：
  //   EchoTalk.lastSpeech() / speechLog()，不上传；测试版的版本角标显示最近一次的（echo-native.js 的 addBeta）。
  // · 想对比时可以临时关掉本机识别：localStorage['echo-sr'] = 'cloud'（只给调试用，界面上没有开关）。
  // · 说完以后（2026-12-17）：还没对上答案就先告诉原生「没有声音了」（speechFeed 送一段空的，speechStart 的回话里有 fin 才认），
  //   等它把听到的认完（final）再打分，最多 0.7 秒——以前一判断说完就把识别扔掉，最后零点几秒常常没认出来，「明明说了最后一个词却算没说」。
  // · 几种听法：事件里的 alts 是识别自己排出来的前几种（原生的 alternatives / transcriptions），跟着结果一起交给 game.js 挑（altCut）。
  // off：这次打开 App 不再用本机的原因；offAt：'fails' 是什么时候记的（2 分钟以后再给它一次机会）；noAlts：不要「几种听法」
  let lastStart = 0;
  const NSP = { st: null, off: '', offAt: 0, fails: 0, noPre: false, noAlts: false };
  const SRLOG = [];
  const nspHas = () => { try { const N = window.EchoNative; return !!(window.ECHO_IOS && N && typeof N.speechStart === 'function' && typeof N.speechState === 'function' && typeof N.speechStop === 'function'); } catch (e) { return false; } };
  const nspUsable = st => !!st && st.onDevice !== false && st.auth !== 'denied' && st.auth !== 'restricted';
  // 现在口语题会不会先用本机识别（还没问到原生的状态时先当能用：开不起来同一次里就改走云端）
  // 「连着两次没认出来」只歇 2 分钟（歇过以后再一次没认出来就又歇）：以前这次打开 App 都不用了，没登录的人后面就一道口语题都做不了
  const localSR = lang => {
    if (NSP.off === 'fails' && Date.now() - NSP.offAt > 120000) { NSP.off = ''; NSP.fails = 1; }
    // speechState 只查英语。英语没有装，仍应允许别的课程用自己的地区码试开。
    const st = NSP.st, other = !!(lang && lang.apple && st && st.locale && lang.apple !== st.locale);
    return nspHas() && !NSP.off && (!st || nspUsable(st) || (other && !/^(denied|restricted)$/.test(st.auth))) && LS('echo-sr') !== 'cloud';
  };
  function nspRefresh() {
    if (!nspHas()) return Promise.resolve(null);
    return nativeCall('speechState', [], 4000).then(r => {
      if (r.type !== 'ok') return NSP.st;
      try { NSP.st = JSON.parse(r.data || '{}'); } catch (e) { return NSP.st; }
      // 家长后来在「设置」里打开了语音识别 / 手机能用了：不再记着「用不了」（连着两次没认出来的 'fails' 这次打开 App 一直记着）
      if (NSP.off && NSP.off !== 'fails' && nspUsable(NSP.st) && NSP.st.auth === 'authorized' && NSP.st.available !== false) { NSP.off = ''; NSP.fails = 0; }
      return NSP.st;
    });
  }
  // 本机识别一次：→ { text, err, how }；本机没认出字、要改走云端时 → null（D.fell 写着原因；D.micP 是开麦克风的那一次、D.pre 是已经录好的声音，云端接着用）
  const PRE_SEC = 20;   // 给云端接着用的声音最多存多少秒
  // 识别引擎自己的错：原生的 error 事件、开的时候报错、一直不回话。1110（没听到说话）不算；「没有 / 不允许」「正在下模型」「没认出字」各有各的走法，也不算
  const engBad = (code, nerr) => /^(error|end-error|timeout|busy)$/.test(code) && !/\b1110\b/.test(nerr || '');
  // 说到一半停下来想下一个词的人别掐断（2026-11-24，老板在西语「说出回答」里：「这个我都没说完，他就停止识别了」——
  // 这句话 6 个词，听到 4 个，停了不到 1 秒就交卷了）。o.units：这句话大约有几个词（game.js 按题目算的，**只管等多久，不交给识别**）。
  // 听到的够数 → 0（照原来的 0.4 / 0.6 秒）；只差一点（八成以上）→ 1300；差得多 → 2000：不出声要满这么多毫秒才算说完。
  // 说对了照样当场结束（o.match）；真的只想说这么多的，等这一会儿、或者自己点一下话筒
  function lackWait(o, text, count) {
    // o.lack(文字)：几个答案长短不一样时（Boss 战的三句回答），照现在最像的那一句算有几个词；没有就用 o.units
    const exp = o ? (o.lack && o.lack(text)) || (o.units > 0 ? o.units : 0) : 0;
    if (!exp || !text) return 0;
    const got = count(text);
    // o.patient（game.js：零基础、入门和初级两档）：再放宽一半——只差一点 2 秒，差得多 3 秒。
    // 2026-11-24 老板第二张截图（还是老规则的包）：「Mis amigos son divertidos」后面想了至少 1.4 秒才要说「y curiosos」，2 秒对零基础偏紧
    const k = o.patient ? 1.5 : 1;
    return got >= exp ? 0 : Math.round((got >= exp * 0.8 ? 1300 : 2000) * k);
  }
  function nativeListen(o, D) {
    return new Promise(resolve => {
      const N = window.EchoNative, id = ++nid, now = () => performance.now();
      const short = !!o.short, need = o.pause || (o.long ? 1500 : short ? 400 : 600);   // o.pause：想好了再接着说的停顿有多长（「一分钟说说你自己」，teach/minute.js）
      let done = false, nok = false, mic = null, started = 0, text = '', chg = 0, voice = false, voiceOff = 0, tick = 0, tm = 0, raw = '';
      let pend = [], pendN = 0, q = [], preN = 0, loudN = 0, heardTold = false, told = false, sa = false;
      let cands = [], ending = '', endT = 0, sent = false;   // cands：识别自己给的几种听法；ending：正在收尾（wrapUp），是因为什么结束的
      const segs = [], pre = [], st = { pos: 0 }, vm = voiceMeter();
      // again：上一次引擎出错时已经录到的声音（自动再试的这一次先把它交过去）；over：那时候他已经说完了（或者自己点了停），交完就收尾
      const again = D.again || null, over = again ? D.over : '';
      D.again = null; D.over = ''; D.bad = false; D.eng = 'device'; D.fed = 0; D.mine = id;
      const say = s => { if (o.onState) o.onState(s); };
      // 别的语言的课：第一个词、有几个词交给 LANG（o.head / o.count；日语、中文没有空格）
      const first = o.head || (s => (s.split(' ')[0] || '').toLowerCase()), nUnits = o.count || (s => s.split(' ').length);
      const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
      const stopNative = () => { try { N.speechStop(++nid); } catch (e) { /* 不在 App 里 */ } };
      // 收尾。原生还没回 speechStart 的（比如麦克风被拒得比原生开好还快）：等它回了 ok 再叫停一次，别让那一次一直开着
      const cleanup = () => {
        window.removeEventListener('echo-speech', onEv); clearInterval(tick); clearTimeout(tm); clearTimeout(tmWait); if (SR.stop === userStop) SR.stop = null;
        if (NWS[id]) {
          // 停止命令不带会话号。上一题迟到的回执，不能关掉新题的识别。
          NWS[id] = type => { delete NWS[id]; if (type === 'ok' && lastStart === id) stopNative(); };
          setTimeout(() => { delete NWS[id]; }, 60000);
        }
      };
      // 有没有人声：网页量到的（响过 0.2 秒以上）或者原生说出过声
      const webVoice = () => vm.on != null && vm.all >= .2;
      const heardVoice = () => webVoice() || D.voice != null;
      const vo = () => ((webVoice() ? 'w' : '') + (D.voice != null ? 'n' : '')) || '-';
      // 设置里的「话筒测试」（o.keep）：这一次录到的声音还给它放一遍，只在内存里
      const kept = r => { if (o.keep && preN) r.wav = wavBytes(pre, preN, mic ? mic.rate : LM.rate); return r; };
      // 结束、不改走云端：麦克风照云端那样预热着（15 秒内再点不用重开）
      const end = r => {
        if (done) return; done = true;
        stopNative(); cleanup(); D.vo = vo(); D.nalt = cands.length;
        if (mic) lmRelease();
        resolve(kept(r));
      };
      // 本机没认出字：改走云端（null）。麦克风接着录，录到的存进 D.pre（cloudListen 接手时一起交过去）；「没有 / 不允许」、连着两次没认出来记住。
      // preparing：这门语言的模型手机正在下（第一次用）——这一句走云端，什么都不记，装好了下一句就用本机
      const fall = (code, soft) => {
        if (done) return; done = true;
        stopNative(); cleanup();
        D.fell = code = code || 'error'; D.vo = vo(); D.pre = pre; D.over = ending;
        D.bad = engBad(code, D.nerr);
        if (code === 'unavailable' || code === 'denied' || code === 'restricted') NSP.off = code;
        else if (soft || code === 'preparing') { /* 不算进「连着两次没认出来」（见 check 里的 stuck） */ }
        else if (code === 'notext' && loudN < (mic ? mic.rate : 16000) * 0.6) { /* 只有一点点声音：多半是人没说清楚，不怪手机 */ }
        else if (D.bad && D.retry) { /* 马上自动再试一次（listenOnce）：先不数 */ }
        else if (code !== 'end-background' && (NSP.fails += D.bad && again ? 2 : 1) >= 2) { NSP.off = 'fails'; NSP.offAt = Date.now(); }
        resolve(null);
      };
      // 把攒着的不满 0.1 秒的声音也送过去
      const flush = () => {
        if (!pendN) return;
        const b = pcmB64(glue(pend, pendN), mic.rate, st); pend = []; pendN = 0;
        if (nok) feed(b); else if (q.length < 150) q.push(b);
      };
      // 告诉原生「没有声音了」（一段空的 speechFeed）：它把已经听到的认完，最后发 final（哪怕是空的）
      const sendEnd = () => { if (done || sent || !nok || !D.canFin) return; flush(); sent = true; try { N.speechFeed(id, ''); } catch (e) { /* 老的壳子 */ } };
      // 说完了（或者自己点了停）、还没对上答案：手机多半还压着最后零点几秒没认完，这时候交卷会丢掉最后一个词。
      // 先告诉它没有声音了，等它认完再打分：最多等 0.7 秒（一个字都还没出来时 2 秒：刚打开 App 时手机出第一个字就要 2 秒）；等的时候对上了当场结束、再点一下话筒也当场结束。
      // 老的壳子没有这一步（speechStart 的回话里没有 fin）：照旧当场结束
      const wrapUp = how => {
        if (!/^(user|done|max|silence)$/.test(how) || !mic || (nok && !D.canFin) || !(text.trim() || heardVoice() || vm.on != null)) return false;
        ending = how; endT = now(); clearInterval(tick); clearTimeout(tm);
        if (!text) say(tx('tk.asr.busy'));
        // 自己点停的：手指常常比最后一个音先到，再收 0.12 秒
        if (how === 'user') setTimeout(sendEnd, 120); else sendEnd();
        tm = setTimeout(() => finish(ending, true), text ? 700 : nok ? 2000 : 2500);
        return true;
      };
      // 怎么结束的：有字就打分；学的人点了停 → aborted；按计时结束（silence / max / done）又真的没说话 → 没听清；别的一律改走云端
      const QUIET = { silence: 1, max: 1, done: 1 };
      const finish = (how, sure) => {
        if (done) return;
        const bad = how === 'error' && engBad(how, D.nerr) && !text.trim();   // 收尾的时候引擎才报错，也是引擎出错，不是「没听清」「停了」
        if (ending) { if (how !== 'match' && !bad) how = ending; D.fin = now() - endT; }
        else if (!sure && wrapUp(how)) return;
        const t = text.trim();
        if (t) { NSP.fails = 0; end({ text: t, err: null, how, ms: Math.round(now() - D.t0), alts: cands }); return; }
        if (how === 'user') { end({ text: '', err: 'aborted', how }); return; }
        // 来电话、锁屏、切到后台：不是他没说好，按「没答」算（aborted），不扣一次机会
        if (how === 'end-background') { end({ text: '', err: 'aborted', how }); return; }
        if (!heardVoice() && (QUIET[how] || (how === 'error' && /\b1110\b/.test(D.nerr || '')))) { end({ text: '', err: 'no-speech', how }); return; }
        fall(QUIET[how] ? 'notext' : how);
      };
      // 学的人点停：等手机把最后一点认完（wrapUp）；程序叫停（换题、关对话框、要念句子了，hard）：当场结束，不占着话筒
      const userStop = (hard, cancel) => cancel ? end({ text: '', err: 'aborted', how: 'user' }) : finish('user', hard);
      const feed = b => { D.fed++; try { N.speechFeed(id, b); } catch (e) { /* 老的壳子没有 speechFeed */ } };
      // 麦克风的每一小块（AudioWorklet，浮点）：先存一份（改走云端时用），量一下响不响，攒够 0.1 秒换成 16kHz 16 位 PCM 送给原生（原生还没开好就先排着）
      const sink = d => {
        if (sent) return;   // 回放和备用录音也停在空包前
        if (preN < mic.rate * PRE_SEC) { pre.push(d); preN += d.length; }
        if (done) return;   // 已经改走云端：只存着，等 cloudListen 接手
        const rms = rmsOf(d), t = now();
        if (rms > 0.02) loudN += d.length;
        vm.add(rms, d.length / mic.rate, t);
        if (vm.on != null) {
          if (D.wv == null) D.wv = vm.on - D.t0;   // wv：网页量到开始出声的时刻（角标的 say）
          D.we = vm.last - D.t0;                   // we：最后一次出声（话筒测试的「说完到出结果」）
          // 开口了、字还没出来：那一行从「请说」换成「在听」（字出来以前也看得出手机听到了）
          if (!heardTold && told && !text && !ending) { heardTold = true; say(tx('tk.asr.hear')); }
        }
        pend.push(d); pendN += d.length;
        if (pendN >= mic.rate * 0.1) flush();
      };
      // 麦克风开好了就写「请说」：这时候起的声音都存着，原生晚一点开好也不丢
      const tell = () => { if (!told && !done && !ending) { told = true; say(tx('tk.asr.say')); } };
      // 原生开好了、麦克风也开好了：开始计时
      const ready = () => {
        if (done || !nok || !mic || started) return;
        started = now(); D.listen = started - D.t0;
        if (over && D.canFin && !ending) { finish(over); return; }
        if (!ending) tick = setInterval(check, 50);
      };
      // 开麦克风（和云端识别同一个 lmOpen）。被拒 → not-allowed（game.js 弹「去打开」）
      const openMic = () => {
        D.micP = lmOpen().catch(e => ({ err: 'audio-capture', why: (e && e.name) || 'audio' }));
        D.micP.then(m => {
          if (m.err) { if (!done) end({ text: '', err: m.err, why: m.why, how: 'mic' }); return; }
          if (done && !D.pre) { if (!LM.sink && D.mine === id) lmRelease(); return; }   // 麦克风开好以前就结束了（被下一题、或者自动再试的那一次接走了就别碰）
          mic = m; if (D.mic == null) D.mic = now() - D.t0;
          if (again) { again.splice(0).forEach(sink); if (loudN > m.rate * .3) { told = heardTold = true; say(tx('tk.asr.busy')); } }   // 刚才录到的先交过去；已经说过了就写「识别中」，不再请他说
          tell();
          lmTap(sink, D.t0);   // 已经改走云端的：sink 只往 D.pre 里存
          ready();
        });
      };
      // 识别自己给的几种听法（原生的 alts：[{text, conf}]，按可能性从大到小，第一个就是 text；conf 0–1，没有是 0）：前面断开的几段拼上。
      // 只有一种听法时原生不带。挑哪一种、信几成由 game.js 定（altCut）——它们都是识别自己听出来的，识别照样不知道答案
      const candsOf = d => (Array.isArray(d.alts) ? d.alts.slice(0, 5) : []).map(a => ({ text: clean(segs.concat([clean(a && a.text)]).join(' ')), conf: a && a.conf > 0 ? +a.conf : 0 })).filter(a => a.text);
      // 新的字大半是前面那段里的（只是改了几个字、去掉了开头）：不是另起一段
      const redo = (p, was) => { const T = s => (/\s/.test(was) ? s.toLowerCase().split(' ') : Array.from(s)), w = T(was), x = T(p); return x.filter(t => w.includes(t)).length >= x.length / 2; };
      const onEv = e => {
        const d = e && e.detail;
        if (!d || d.sid !== id || done) return;
        if (d.fed != null) D.nfed = d.fed;
        if (d.kind === 'partial' || d.kind === 'final') {
          const p = clean(d.text);
          // 老引擎（SFSpeechRecognizer）在人停顿一下以后，有时从头另起一段（新的字不接着前面的）：前面那段先留着、拼在一起。
          // 只在「停住 0.35 秒以上、第一个词变了、字变少了、里面没几个前面那段的词」时才算另起一段（平常的改字不是这样）。
          // 新引擎（SpeechAnalyzer）每次给的都是整句，不会这样：它把「I lie kick」改成「like it」时，以前会拼成「I lie kick like it」
          if (!sa && p && raw && p !== raw && now() - chg >= 350 && first(p) !== first(raw) && nUnits(p) < nUnits(raw) && !redo(p, raw)) segs.push(raw);
          if (p) raw = p;
          const t = segs.concat(raw ? [raw] : []).join(' ').trim(), cs = p ? candsOf(d) : [];
          if (p) cands = cs;   // 跟着最新的一次走：字没变、这次只剩一种听法了，就是手机拿准了，以前那几种作废
          if (t && (t !== text || cs.length > 1)) {
            if (t !== text) {
              text = t; chg = now();
              D.chg = chg; if (D.first == null) D.first = chg - D.t0;
              say(t);
            }
            if (o.match && o.match(t, cands)) { finish('match'); return; }
          }
          if (d.kind === 'final') finish('final');
        } else if (d.kind === 'voice') {
          voice = !!d.on;
          if (!voice) voiceOff = now();
          if (voice && D.voice == null) D.voice = now() - D.t0;
        } else if (d.kind === 'error') {
          D.nerr = String(d.code || '');   // 比如 kAFAssistantErrorDomain 1101（手机上没有识别模型）；1110 是「没听到说话」
          finish('error');
        } else if (d.kind === 'end') finish('end-' + (d.reason || 'end'));   // 原生自己停了（切后台、最终结果是空的……）
      };
      // 麦克风开着却不出声（lmOpen 查过了，可也有听到一半才断的）：关掉重开一次，接着用同一个 sink；这次识别里只重开一次
      const reMic = () => { D.remic = (D.remic || 0) + 1; LM.sink = null; mic = null; lmShut(); openMic(); };
      // 每 50 毫秒看一眼：说完了没有、太久没有
      const check = () => {
        if (done || ending) return;
        const t = now(), since = t - started;
        // 1 秒一点声音都没进来：重开麦克风；重开了 1.5 秒还是没有 → 按「没声音」回（不卡 5 秒、也不改走云端——云端也是这个麦克风）
        if (mic && !text) {
          const q = lmQuiet();
          if (q > 1000 && !D.remic) { reMic(); return; }
          if (q > 1500 && D.remic) { end({ text: '', err: 'no-speech', how: 'nodata' }); return; }
        }
        // 到最长时间了：字还在往外冒（人还在说）就再给最多 4 秒
        const max = o.maxMs || 8000;
        if (since > max + 4000 || (since > max && !(text && t - chg < 1200))) { finish('max'); return; }
        // 吵的地方原生会一直说「在出声」：网页量到声音已经落回底噪 0.3 秒，就当不出声了
        const on = voice && !(vm.noisy() && vm.still() >= 0.3), off = voice && !on ? t - vm.still() * 1000 : voiceOff;
        if (!text) {
          // 新引擎（边说边出字的那个）：人已经开口 3.5 秒、说了不止半秒，还一个字没有——它多半没在出结果。别干等到最长时间：
          // 这一句马上改走云端（录好的声音一起交过去）。用的是「提前备好」的分析器就先把它关了（这次打开 App 不再用），不算进「连着两次没认出来」；
          // 不是备好的：下一次不要「几种听法」（万一是它拖住的）
          if (sa && vm.on != null && t - Math.max(vm.on, started) > 3500 && mic && loudN >= mic.rate * 0.6) {
            D.stuck = 1;
            if (D.npre && !NSP.noPre) { NSP.noPre = true; fall('notext', true); } else { NSP.noAlts = true; fall('notext'); }
            return;
          }
          // 说了一阵、停了，字还没出来（老引擎要等「没有声音了」才给整句）：别等满 5 秒，收尾让它出字
          // 这句话有好几个词、一共却只出声了不到 0.6 秒（一个词不到 0.15 秒）：多半是说了头一两个词在想，等得和「听到的比这句话少」一样久
          const few = !short && !o.long && o.units > 2 && vm.all < Math.min(0.6, o.units * 0.15);
          if (D.canFin && vm.on != null && vm.all >= 0.25 && !on && t - Math.max(vm.last, off) > (few ? (o.patient ? 3000 : 2000) : (o.long ? 2500 : short ? 1000 : 1700) * (o.patient ? 1.3 : 1))) { finish('silence'); return; }
          if (since > (o.long ? 7000 : 5000) && !on && !(D.canFin && vm.on != null && t - vm.last < 1200)) finish('silence');
          return;
        }
        const still = t - chg;
        const lack = lackWait(o, text, nUnits), old = still >= need && (!on || still >= need + 1200);
        if (!lack) {
          // 有收尾回执、两边都量过人声才并行计时，留出改字的时间。
          const quiet = !on && voiceOff && vm.on != null && t - Math.max(vm.last, voiceOff) >= 300;
          if (old || (D.canFin && !o.long && !o.patient && quiet && still >= 300)) finish('done');
          return;
        }
        if (old) D.lack = lack;   // 照原来的规矩这时候已经交卷了（角标的 w：这一次多等过）
        // 听到的比这句话少：字停住、并且不出声，两样都满 wait 毫秒才算说完。
        // 只看字停没停不行：手机出字比声音晚（新引擎晚 1 秒多），人接着说了、字还没出来，这时再停一下就被当成说完了
        const wait = Math.max(need, lack), sil = on ? 0 : off ? t - off : still;
        if (still >= wait && (on ? still >= wait + 1200 : sil >= wait)) finish('done');
      };
      window.addEventListener('echo-speech', onEv);
      SR.stop = userStop;
      // 第一次要弹「语音识别」的权限框：等久一点，而且等原生问完再开麦克风（两个系统框不一起弹）；平时麦克风和原生一起开，5 秒原生还没开好就改走云端
      const ns = NSP.st, asks = !ns || ns.auth !== 'authorized';
      // 麦克风还没开好（冷的时候要零点几秒）：先写「准备中」，开好了再写「请说」，免得照着「正在听」开口的人头一个字没录进去
      const tmWait = setTimeout(() => { if (!done && !told && !asks) say(tx('tk.asr.wait')); }, 200);
      tm = setTimeout(() => { if (!nok) fall('timeout'); }, asks ? 60000 : again ? 3000 : 5000);
      NWS[id] = (type, data) => {
        delete NWS[id]; if (!ending) clearTimeout(tm);
        let j = {}; try { j = JSON.parse(data || '{}') || {}; } catch (e) { j = {}; }
        if (done) { if (type === 'ok') stopNative(); return; }
        if (type !== 'ok') { if (ending === 'user') { finish('user', true); return; } fall(String(j.error || 'error')); return; }
        nok = true; D.nok = now() - D.t0; D.nms = j.ms; D.neng = j.engine || '';   // 原生用的哪个引擎（iOS 26 的 SpeechAnalyzer / 老的 SFSpeechRecognizer）
        sa = /Analyzer/.test(D.neng);
        D.npre = !!j.pre;   // 这一次用的是不是提前备好的分析器（角标的 sa+）
        D.canFin = !!j.fin;   // 认不认「没有声音了」（空的一段 speechFeed）
        NSP.st = Object.assign(NSP.st || { onDevice: true }, { auth: 'authorized' });   // 开起来了：语音识别的权限有了（下次不用等弹框那么久）
        q.forEach(feed); q = [];   // 开好以前录到的补发
        if (ending) { if (D.canFin) sendEnd(); else finish(ending, true); return; }   // 开好以前就说完了
        if (!D.micP) openMic();
        ready();
      };
      if (!asks) openMic();
      // engine：调试时 localStorage['echo-sr-engine'] = 'sf' 只用老引擎（和新的 SpeechAnalyzer 对比快慢）；平时不带
      const eng = LS('echo-sr-engine') === 'sf' ? { engine: 'sf' } : null;
      // prearm：提前备好的分析器出过「有声音不出字」以后，这次打开 App 不再用它（老的壳子不认这一项）；alts：要不要「几种听法」（平时不写 = 要）
      lastStart = id;
      try { N.speechStart(id, JSON.stringify(Object.assign({ short, long: !!o.long, locale: o.lang ? o.lang.apple : 'en-US', rate: 16000 }, eng, NSP.noPre ? { prearm: false } : null, NSP.noAlts ? { alts: false } : null))); } catch (e) { fall('error'); }
    });
  }
  // 本机识别没认出字、云端又接不上：录好的声音不要了，麦克风照常预热着
  function dropPre(D) {
    if (!D || !D.pre) return;
    D.pre = null;
    lmRelease();
  }
  // 记一次识别的计时（只在内存里，最近 20 次）：listen 点了到开始听、first 第一个字、end 结束、lag 最后一个字变了到结束（说完以后等了多久）
  function srNote(D, r) {
    const now = performance.now(), ms = v => (v == null ? null : Math.round(v));
    // wv：网页量到开始出声（第一个字出来得慢，是识别慢还是人开口晚，看它）；remic：这次听到一半麦克风不出声、重开了几次；stale：预热着的麦克风不出声、开口前重开过几次（这次打开 App 一共）
    const rec = { at: D.at, eng: D.eng || '', short: D.short, how: (r && r.how) || '', ok: !!(r && r.text), err: (r && r.err) || '', fell: D.fell || '',
      listen: ms(D.listen), first: ms(D.first), voice: ms(D.voice), wv: ms(D.wv), end: ms(now - D.t0), lag: D.chg ? ms(now - D.chg) : null, ready: ms(D.ready), nms: D.nms == null ? null : D.nms,
      remic: D.remic || 0, stale: LM.stale };
    if (VMLAST && VMLAST.floor() != null) { rec.floor = Math.round(VMLAST.floor() * 1e4) / 1e4; rec.noisy = VMLAST.noisy() ? 1 : 0; }   // 周围有多吵
    if (D.lack) rec.lack = D.lack;   // 听到的比这句话少、多等了（lackWait 的毫秒数；角标的 w）
    if (D.we != null) rec.we = ms(D.we);
    if (D.fin != null) rec.fin = ms(D.fin);   // 说完以后等手机把最后一点认完，等了多少毫秒（角标的 f）
    if (D.nalt > 1) rec.nalt = D.nalt;        // 识别给了几种听法（角标的 a；pick 是打分用了第几种，game.js 打完分写进来）
    if (D.nerr) rec.nerr = D.nerr;
    if (D.tried) rec.tried = D.tried;         // 引擎出错、自动再试过一次：第一次是什么错
    // 本机识别那几样（试过本机才有）：开麦克风 / 原生开好用了几毫秒、送过去几段声音、原生说收到几段、有没有人声（w 网页 / n 原生 / - 没有）、这次打开 App 还用不用本机
    if (D.fed != null) Object.assign(rec, { mic: ms(D.mic), nok: ms(D.nok), fed: D.fed, nfed: D.nfed == null ? null : D.nfed, vo: D.vo || '', off: NSP.off || '', neng: D.neng || '', pre: D.npre ? 1 : 0, stuck: D.stuck || 0, noPre: NSP.noPre ? 1 : 0 });
    SRLOG.push(rec); if (SRLOG.length > 20) SRLOG.shift();
    if (r) r.eng = rec.eng;
    return r;
  }
  // 给 game.js 的几句话：设置页「口语自动打分：本机识别」、开口前小检查用的是哪个、周报诊断一行
  function srText(k, p) {
    if (k === 'env') return tx('tk.sr.env');
    if (k === 'chk') return p === 'device' ? tx('tk.sr.chk.dev') : tx('tk.sr.chk.cloud');
    if (k === 'rp') return tx('tk.sr.rp', p);
    return '';
  }
  // o.onState(文字)：「🎤 请说……」和边说边出来的文字；o.match(文字) → true 就立刻结束；o.short：单词/短语（停顿等得短一点）
  // iPhone 上先试本机识别（nativeListen），不行再走下面的云端识别（cloudListen）。返回值多一个 eng：'device' 本机 / 'cloud' 云端
  async function listenOnce(o) {
    o = Object.assign({}, o);
    // 长句子慢慢念 8 秒不够：按这句话有几个词放宽（一个词约 1 秒，最多 15 秒）；调用的地方自己给了 maxMs 的不动
    // o.patient（零基础、入门和初级）：念得慢、中间还要想词——3 个词以上就放宽，一个词约 1.5 秒，最多 18 秒
    const un = Math.max(o.units || 0, o.unitsMax || 0);   // 几个答案长短不一样：最长录多久按最长的那个
    if (!o.maxMs && o.patient && un > 2) o.maxMs = Math.min(18000, 4000 + un * 1500);
    else if (!o.maxMs && un > 5) o.maxMs = Math.min(15000, 3000 + un * 1000);
    const current = sessionCheck();
    const D = { at: Date.now(), t0: performance.now(), short: !!o.short, eng: '', fell: '' }, meter0 = VMLAST;
    let r = null;
    // 云端用不了的原因（'' = 用得了）。用不了的，本机引擎出错时自动再试一次
    const noCloud = () => (o.noCloud ? 'lang' : shutWhy('asr') ? 'shut' : !cloudSR() ? 'nokey' : cloudOn() && !(ACC() && ACC().signed()) ? 'signin' : '');
    if (localSR(o.lang) && !C) {
      D.retry = !!noCloud();
      r = await nativeListen(o, D);
      if (!r && D.bad && D.retry && !document.hidden) {
        D.tried = D.fell + (D.nerr ? ' ' + D.nerr : ''); D.retry = false; D.again = D.pre || []; D.pre = null; D.fell = D.nerr = '';
        r = await nativeListen(o, D);
      }
    }
    if (!r && D.fell) {
      // 本机没认出字，云端又用不了（没有密钥 / 云端模式没登录）：
      //   本机这次打开 App 不用了（unavailable / denied / 连着两次）→ 和以前没有 AI 时一样（game.js 走「先跳过」、请他登录）；
      //   本机还能用（只是这一次没认出来）→ 按「没听清」回：有提示、算一次尝试，再说一次
      //   引擎自己出错、自动再试一次还是出错 → 'engine'：不算他没说好（game.js 换成听的题）
      // o.noCloud：别的语言的课在云端模式里、服务器不认这门语言（GET /v1/me 没有 speechLangs 或者里面没有它，game.js 看），也按「云端用不了」算
      const why = noCloud();
      //   preparing（这门语言的模型手机正在下）→ 告诉他等一会儿，这一题可以先跳过
      if (why) { const pre = D.pre; dropPre(D); r = D.fell === 'preparing' ? { text: '', err: 'nokey', why: 'preparing' } : D.bad ? { text: '', err: 'engine', why: 'device', how: D.fell, loud: /[wn]/.test(D.vo || '') } : NSP.off ? { text: '', err: 'nokey', why } : { text: '', err: 'no-speech', why: 'device', how: D.fell };
        if (o.keep && pre && pre.length) r.wav = wavBytes(pre, pre.reduce((a, x) => a + x.length, 0), LM.rate); }
    }
    if (!r && o.noCloud) { dropPre(D); r = { text: '', err: 'nokey', why: 'lang' }; }
    if (!r && !current()) { dropPre(D); r = { text: '', err: 'aborted', how: 'user' }; }
    if (!r) { D.eng = 'cloud'; r = await cloudListen(o, D, current); }
    if (VMLAST !== meter0) addSaid(VMLAST);   // 最后那把尺子量过全部的声音（改走云端、再试一次的时候，前面录的会先补进去）
    // 没拿到字：把「🎤 请说……」「🎧 识别中……」那一行清掉（每个调用的地方都显示这一行，不清就像卡住了；提示由调用的地方按 fail 写）
    if (r && !r.text && o.onState) { try { o.onState(''); } catch (e) { /* 页面已经换了 */ } }
    return srNote(D, r);
  }
  async function cloudListen(o, D, current) {
    if (shutWhy('asr')) { dropPre(D); return { text: '', err: 'nokey', why: 'shut' }; }   // 这里没开联网听写：不开麦克风、不请他登录
    if (!cloudSR()) { dropPre(D); return { text: '', err: 'service-not-allowed' }; }
    if (cloudOn() && !(ACC() && ACC().signed())) { dropPre(D); return { text: '', err: 'network', why: noteAi('asr', '{"error":"auth"}') }; }   // 云端模式没登录：不开麦克风
    if (C) { dropPre(D); return { text: '', err: 'busy' }; }   // 正在和岛民聊天，麦克风被占着
    // iPhone 的本机识别没认出字、接着走这里：用它开着的那个麦克风，它录好的声音（D.pre）先补进来
    // 麦克风还没开好就点了停：记着，开好了也不听（以前这时候点停没反应）
    let quit = false;
    const early = SR.stop = () => { quit = true; };
    const tmWait = D.micP ? 0 : setTimeout(() => { if (o.onState && !quit) o.onState(tx('tk.asr.wait')); }, 200);   // 冷的麦克风要零点几秒才开好：先写「准备中」
    const mic = D.micP ? await D.micP : await lmOpen().catch(e => ({ err: 'audio-capture', why: (e && e.name) || 'audio' }));
    clearTimeout(tmWait);
    if (SR.stop === early) SR.stop = null;
    if (mic.err) return { text: '', err: mic.err, why: mic.why };
    if (quit || !current()) { D.pre = null; lmRelease(); return { text: '', err: 'aborted', how: 'user' }; }
    D.listen = performance.now() - D.t0;
    const rate = mic.rate, chunks = [], st = { pos: 0 }, t0 = performance.now(), vm = voiceMeter();
    let len = 0, quiet = 0, done = false, over = false, ready = false, queue = [], pend = [], pendN = 0, texts = [], cur = '', grace = 0, inSpeech = false;
    let dead = RTA.fails >= 3 && Date.now() - RTA.at < 60000;
    const said = () => vm.on != null;   // 开过口（响够 0.1 秒；桌子碰一下、点话筒的那一声不算——以前 3 小块、二十几毫秒就算，1.8 秒后就「说完了」）
    return new Promise(res => {
      const resolve = r => { if (o.keep && len) r.wav = wavBytes(chunks, len, rate); res(r); };
      const full = () => (texts.join(' ') + ' ' + cur).replace(/\s+/g, ' ').trim();
      const cnt = o.count || (s => s.split(' ').filter(Boolean).length);
      let wd = 0;   // 麦克风不出声的看门狗（下面 mic.sink 之后才开）
      const fail = d => { if (dead) return; dead = true; RTA.fails++; RTA.at = Date.now(); if (d) noteAi('asr-rt', d); };
      const heard = () => {
        const t = full(); if (!t) return;
        if (t !== D.lastT) { D.lastT = t; D.chg = performance.now(); if (D.first == null) D.first = D.chg - D.t0; }
        if (o.onState) o.onState(t);
        if (o.match && o.match(t)) finish('match');
      };
      const sock = dead ? null : asrSock((type, data) => {   // 别的语言的课：网址带上 ?lang=（第二个参数，在这个回调后面）
        if (over) return;
        if (type === 'open') {
          sock.send(JSON.stringify({ type: 'session.update', session: { modalities: ['text'], input_audio_format: 'pcm', sample_rate: 16000, input_audio_transcription: { language: o.lang ? o.lang.cloud : 'en' },
            turn_detection: { type: 'server_vad', threshold: 0.2, silence_duration_ms: o.short ? 400 : o.long ? 1000 : 600 } } }));
          ready = true; D.ready = performance.now() - D.t0; queue.forEach(s => sock.send(s)); queue = [];
        } else if (type === 'message') {
          let m; try { m = JSON.parse(data); } catch (e) { return; }
          if (m.type === 'conversation.item.input_audio_transcription.text') { clearTimeout(grace); cur = (m.text || '') + (m.stash || ''); heard(); }
          else if (m.type === 'conversation.item.input_audio_transcription.completed') {
            RTA.fails = 0; inSpeech = false; texts.push(m.transcript || ''); cur = ''; heard();
            // 说完一段：稍等一下，孩子没接着说就结束（句子中间停顿了会接着识别下一段）。
            // 听到的比这句话少（lackWait）：多等一会儿——服务器是停了 vad 毫秒才说「这一段完了」的，这里补到一共不出声 lack 毫秒
            const lack = lackWait(o, full(), cnt), vad = o.short ? 400 : o.long ? 1000 : 600;
            if (lack) D.lack = lack;
            clearTimeout(grace); grace = setTimeout(() => finish('done'), Math.max(o.pause ? o.pause - vad : o.short ? 200 : o.long ? 1500 : 500, lack - vad));
          } else if (m.type === 'input_audio_buffer.speech_started') { inSpeech = true; clearTimeout(grace); }
          else if (m.type === 'error') fail(JSON.stringify(m.error || m).slice(0, 200));
        } else if (type === 'error' || type === 'closed') fail(type === 'error' ? String(data || '') : '');
      }, o.lang && o.lang.cloud);
      // 整包和尾包走同一套换采样率状态。手动停时别扔掉不足 0.1 秒的尾音。
      const flush = () => {
        if (dead || !pendN) return;
        const s = JSON.stringify({ type: 'input_audio_buffer.append', audio: pcmB64(glue(pend, pendN), rate, st) });
        pend = []; pendN = 0;
        if (ready) sock.send(s); else if (queue.length < 120) queue.push(s);
      };
      const finish = async why => {
        if (done) return; done = true;
        // 教学课的定时停要交出现有文字。换页才丢弃，两者都不用等尾包或重传。
        const immediate = why === 'hard' || why === 'cancel';
        if (!immediate && ready) flush();
        // 最后一包交完就通知上游，等回字时服务器才知道已没有声音。
        if (sock && ready) { try { sock.send(JSON.stringify({ type: 'session.finish' })); } catch (e) {} }
        clearTimeout(grace); clearInterval(wd); SR.stop = null; lmRelease();
        // 本机先判断说完了，但实时识别还没把这一段认完（刚连上 / 网慢，服务器还压着没处理的声音）：
        // 最多再等 2.5 秒它的「认完了」——只拿到半句就交卷会被当成说错
        const settled = () => texts.length && !inSpeech && !cur;
        if (!immediate && why !== 'match' && why !== 'done' && sock && ready && !dead && said() && !settled()) {
          // 等的时候换页了（cancel）：马上收，不然下一页点话筒会被当成「停」
          const t1 = performance.now(), stop = (hard, cancel) => { if (cancel) cut = true; };
          let cut = false;
          SR.stop = stop;
          await new Promise(r => { const iv = setInterval(() => { if (cut || settled() || dead || performance.now() - t1 > (why === 'user' ? 700 : 2500)) { clearInterval(iv); r(); } }, 40); });
          if (SR.stop === stop) SR.stop = null;
          if (cut) { over = true; clearTimeout(grace); if (sock) setTimeout(() => sock.close(), 400); return resolve({ text: '', err: 'aborted', how: 'user' }); }
        }
        over = true; clearTimeout(grace);
        const partial = !settled() && why !== 'match' && why !== 'user';
        if (sock) setTimeout(() => sock.close(), 400);
        if (!current()) return resolve({ text: '', err: 'aborted', how: 'user' });
        if (immediate) {
          const text = why === 'cancel' ? '' : full();
          return resolve({ text, err: text ? null : 'aborted', how: 'user' });
        }
        const t = full();
        if (t && !partial) return resolve({ text: t, err: null, ms: Math.round(performance.now() - t0), how: why });
        // how 也带上（只给角标 / speechLog 看：云端这条路没出字时分得清是没人说话 silence、到时间了 max、还是麦克风不出声 nodata）
        if (!said() || len < rate * 0.3) return resolve(t ? { text: t, err: null, how: why } : { text: '', err: why === 'user' ? 'aborted' : 'no-speech', how: why });
        // 实时识别没认完（或者没连上）：录好的整段重新识别；整段也失败就用手上的半句
        if (o.onState) o.onState(tx('tk.asr.busy'));
        const w = await wholeAsr(chunks, len, rate, o.lang && o.lang.cloud);
        if (!current()) return resolve({ text: '', err: 'aborted', how: 'user' });
        resolve(w.text || !t ? Object.assign(w, { how: 'whole' }) : { text: t, err: null, how: 'partial' });
      };
      SR.stop = (hard, cancel) => finish(cancel ? 'cancel' : hard ? 'hard' : 'user');
      const sink = d => {
        if (done) return;
        chunks.push(d); len += d.length;
        // 攒够 0.1 秒送一次
        if (!dead) {
          pend.push(d); pendN += d.length;
          if (pendN >= rate * 0.1) flush();
        }
        const now = performance.now(), loud = vm.add(rmsOf(d), d.length / rate, now);
        if (vm.on != null) { if (D.wv == null) D.wv = vm.on - D.t0; D.we = vm.last - D.t0; }
        // 本机的停顿判断只是保底：实时识别正常时它会先结束；不正常时停 1.1 秒就整段识别
        if (loud) quiet = 0;
        else if (said()) { if (!quiet) quiet = now; else if (now - quiet > (o.pause ? o.pause + 1100 : o.long ? 2600 : dead ? 1100 : lackWait(o, full(), cnt) ? Math.max(2600, lackWait(o, full(), cnt) + 600) : 1800)) finish('silence'); }
        if (now - t0 > (o.maxMs || 8000)) finish('max');
        else if (!said() && now - t0 > 5000) finish('silence');
      };
      // 接上麦克风：点话筒以后已经来了的声音先补进去（预热着的麦克风，开头不丢）；接在本机识别后面时，声音在 D.pre 里，下面补
      if (D.pre && D.pre.length) LM.sink = sink; else lmTap(sink, D.t0);
      // 麦克风不出声（2026-11-22）：上面的计时都在收到声音时才跑，一点声音都没有就会一直等。每 0.2 秒看一眼：
      // 1 秒没有新的声音 → 重开一次麦克风（接着用同一个 sink）；重开了 1.5 秒还是没有 → 按没听清结束；兜底：超过最长时间 1.5 秒照样结束
      let remic = false;
      wd = setInterval(() => {
        if (done) { clearInterval(wd); return; }
        if (performance.now() - t0 > (o.maxMs || 8000) + 1500) { finish('max'); return; }
        const q = lmQuiet();
        if (q > 1000 && !remic) {
          remic = true; D.remic = (D.remic || 0) + 1;
          lmShut();
          // 开好时这一题已经结束了：麦克风要是没被下一题接走（sink 还空着）就照常预热着、15 秒后关；被接走了就别碰
          lmOpen().catch(() => ({ err: 'audio-capture' })).then(m => { if (m.err) { if (!done) finish('nodata'); return; } if (done) { if (!LM.sink) lmRelease(); return; } lmTap(sink, 0); });
        } else if (q > 1500 && remic && !said()) finish('nodata');
      }, 200);
      // 本机识别录好的声音（没认出字才到这里）：先按原来的顺序补进来，再接着录。里面已经有人声就显示「识别中」，不叫人再说一遍
      const pre = D.pre; D.pre = null;
      if (pre) pre.forEach(sink);
      if (o.onState && !done) o.onState(tx(pre && said() ? 'tk.asr.busy' : 'tk.asr.say'));
    });
  }

  // ---------- 家长：设置服务地址 / 家庭口令；看记录；须知 ----------
  function configure() {
    // 云端模式：没有密钥、服务地址可设，「设置服务」换成账号页（account.js）
    if (cloudOn()) { if (ACC()) ACC().accountSheet(); return; }
    // 销售版：用首次设置向导的那一页（粘贴、「测试」、「怎么开通？」），要家长密码
    if (window.EchoNative && window.EchoSetup && EchoSetup.sales && EchoSetup.sales()) { if (G.parentOk) G.parentOk(tx('tk.cfg.why'), () => EchoSetup.open('key', true)); return; }
    if (window.EchoNative) {   // 安卓 APK：家长在这台手机上填一次百炼密钥（只存在这台手机里），直连阿里云
      if (G.parentOk && !G.parentOk(tx('tk.cfg.why'))) return;
      const k = prompt(tx('tk.cfg.key'), '');
      if (k === null) return;
      if (k.trim() === 'clear') EchoNative.setKey('');
      else if (k.trim()) EchoNative.setKey(k.trim());
      G.toast(tx(direct() ? 'tk.cfg.ok' : 'tk.cfg.nokey'));
      if (G.renderHome) G.renderHome();
      return;
    }
    const cur = relayUrl();
    const u = prompt(tx('tk.cfg.url'), LS('echo-talk-url') || cur);
    if (u === null) return;
    LS('echo-talk-url', u.trim() || null);
    const c = prompt(tx('tk.cfg.code'), LS('echo-talk-code'));
    if (c !== null) LS('echo-talk-code', c.trim() || null);
    G.toast(tx('tk.cfg.now', { url: relayUrl() || tx('tk.cfg.none') }));
    if (G.renderHome) G.renderHome();
    relayAsk();   // 别的课：换了服务地址，重新问它会不会用这门语言聊
  }
  const npcOf = r => (r.sc ? null : NPCS.byId[r.npc]) || { zh: r.nz || r.nm || r.npc, name: r.nm || r.npc };
  // 记录里岛民的名字：中文界面用中文名，英语界面用英文名（中文名是内容）
  const nameOf = n => { const z = gloss({ zh: n.zh }); return z != null ? z : n.name; };
  // 安全标记的原因：模型写的那句；本机查到的（老记录里存的是中文那句）按界面语言显示
  const whyOf = r => (!r.why || (I18N && r.why === I18N.t('tk.why.def', null, 'zh')) ? tx('tk.why.def') : r.why);
  const turnsHTML = (r, n) => r.turns.map(t => '<div class="' + t.who + (t.typed ? ' typed' : '') + '"' + (t.typed ? ' data-typed="' + hx('tk.log.typed') + '"' : '') + '>' + (t.who === 'you' ? hx('tk.log.me') : hx('tk.log.who', { name: n.name })) + G.esc(t.text) + '</div>').join('');
  function showLog() {
    const esc = G.esc;
    const rows = mineLog().map(r => {
      const n = npcOf(r);
      return '<div class="tk-lr"><b>' + esc(nameOf(n)) + '</b> <small>' + new Date(r.t).toLocaleString(loc()) + (r.eval ? ' · ' + '★'.repeat(r.eval.stars) + (r.eval.done ? ' · 🎯' : '') : '') + (r.voice != null ? hx('tk.log.voice', { n: r.voice }) : '') + '</small>' +
        turnsHTML(r, n) + '</div>';
    }).join('') || '<p>' + hx('tk.log.none') + '</p>';
    G.openModal('<h2>' + hx('tk.foot.log') + '</h2><p class="muted">' + hx('tk.log.p') + '</p><div class="tk-logs">' + rows + '</div><button class="btn" data-act="close">' + hx('g.close') + '</button>');
  }
  // 家长看看：有安全标记的聊天（孩子说到难过、被欺负、有危险……）全文。要家长密码；看过的点「家长看过了」，周报就不再提示
  let parentUntil = 0;
  function concernSheet(again) {
    if (!canMark()) return;
    if (!again || Date.now() > parentUntil) {
      if (G.parentOk && !G.parentOk(tx('g.set.saf.look'))) return;   // game.js 的字表：「看需要注意的聊天」
      parentUntil = Date.now() + 5 * 60000;
    }
    const esc = G.esc, T = state(), list = T.log.filter(r => r.concern);
    const leg = legWorry('worryRows', []).map(w => '<div class="tk-concern"><b>' + esc(w.day) + '</b><p class="why">⚠️ ' + esc(w.text) + '</p>' + (w.more ? '<p>' + esc(w.more) + '</p>' : '') + (w.seen ? '<small>' + hx('tk.concern.seen') + '</small>' : '<button class="btn small" data-act="talk_ack" data-w="' + w.i + '">' + hx('tk.concern.seen') + '</button>') + '</div>').join('');
    const rows = leg + list.map(r => {
      const n = npcOf(r);
      return '<div class="tk-concern"><b>' + esc(nameOf(n)) + '</b> <small>' + new Date(r.t).toLocaleString(loc()) + '</small>' +
        '<p class="why">⚠️ ' + esc(whyOf(r)) + '</p><div class="tk-lr">' + turnsHTML(r, n) + '</div>' +
        (r.seen ? '<small>' + hx('tk.concern.seen') + '</small>' : '<button class="btn small" data-act="talk_ack" data-t="' + r.t + '">' + hx('tk.concern.seen') + '</button>') + '</div>';
    }).join('') || leg || '<p>' + hx('tk.concern.none') + '</p>';
    G.openModal('<h2>' + hx('tk.concern.btn') + '</h2><p class="muted">' + hx('tk.concern.p') + '</p><div class="tk-logs">' + rows + '</div><button class="btn" data-act="close">' + hx('g.close') + '</button>');
  }
  function privacySheet() {
    if (cloudOn()) {   // 云端模式：经过回声岛的服务器，服务器不存聊天记录（举报的那几句存 90 天）
      G.openModal('<h2>' + hx('tk.pv.h') + '</h2><ul class="tk-notice">' +
        hx('tk.pv.s1', { l: aiLabel() }) + hx(EchoAccount.aiK('ac.pv.s2')) + (nspHas() ? hx('tk.pv.dev') : '') + hx('tk.pv.role') + hx('tk.pv.safe') + hx('ac.pv.s5') + hx('tk.pv.name') + '</ul>' +
        '<div class="tk-btns"><button class="btn ghost small" data-act="suDoc" data-doc="privacy">' + hx('tk.pv.doc') + '</button>' + (memOk() ? '<button class="btn ghost small" data-act="talk_forget">' + hx('tk.pv.forget') + '</button>' : '') + '</div><button class="btn" data-act="close">' + hx('g.ok') + '</button>');
      return;
    }
    if (window.EchoSetup && EchoSetup.sales && EchoSetup.sales()) {   // 销售版：没有中转服务，用的是家长自己的阿里云账号
      G.openModal('<h2>' + hx('tk.pv.h') + '</h2><ul class="tk-notice">' +
        hx('tk.pv.s1', { l: aiLabel() }) + hx('tk.pv.s2') + (nspHas() ? hx('tk.pv.dev') : '') + hx('tk.pv.role') + hx('tk.pv.safe') + hx('tk.pv.s5', { n: Math.round(DAILY_SEC / 60) }) + hx('tk.pv.name') + '</ul>' +
        '<div class="tk-btns"><button class="btn ghost small" data-act="suDoc" data-doc="privacy">' + hx('tk.pv.doc') + '</button>' + (memOk() ? '<button class="btn ghost small" data-act="talk_forget">' + hx('tk.pv.forget') + '</button>' : '') + '</div><button class="btn" data-act="close">' + hx('g.ok') + '</button>');
      return;
    }
    G.openModal('<h2>' + hx('tk.pv.h') + '</h2><ul class="tk-notice">' +
      hx('tk.pv.w1') + (nspHas() ? hx('tk.pv.dev') : '') + hx('tk.pv.role') + hx('tk.pv.safe') + hx('tk.pv.w4') + hx('tk.pv.w5') + hx('tk.pv.name') + '</ul>' +
      '<div class="tk-btns">' + (memOk() ? '<button class="btn ghost small" data-act="talk_forget">' + hx('tk.pv.forget') + '</button>' : '') + '</div><button class="btn" data-act="close">' + hx('g.ok') + '</button>');
  }

  function init(api) {
    G = api;
    nspRefresh();   // iPhone：本机识别能不能用（不弹框）
    dropMem();      // 公开版：孩子、青少年以前记下的小事删掉
    // 哪里开了什么有变化（问到了、换了地方、确认了年龄）：聊天页开着就重画
    window.addEventListener('echo-open', () => { shutAt = ''; dropMem(); const h = $('.tk-home'); if (h && !C) h.outerHTML = homeHTML(); });
    relayAsk();     // 别的课（网页版）：问一次中转服务会不会用这门语言聊（英语课、云端模式、APK 直连不问）
    // 聊到一半换了人（账号变小、撤回了同意）：这一段算原来那个人的，马上收起来
    if (window.EchoWho && EchoWho.on) EchoWho.on('change', () => { dropMem(); const c = C; if (c && (c.w || '') !== g13()) { end('back'); if (C === c) close(); } });
    return {
      talk_open: t => open(t.dataset.npc),
      talk_topic: () => openTopic(),
      // 委托没完成点「再试一次」：接着聊，先不告诉大地图结果（again）
      talk_again: t => { const id = t.dataset.npc, last = LAST; if (C && C.npc.quest && !(C.rec && C.rec.goal)) C.again = true; close(); open(id === 'dyn' ? last : id); },
      talk_end: () => end('btn'),
      // 「返回」：评价出来了就关掉；还在聊就「结束并评价」（老版 game.js 的返回键调这个，也不会把这段聊天丢掉）
      talk_close: () => end('back'),
      talk_cfg: () => configure(),
      talk_log: () => showLog(),
      talk_help: () => help(),
      talk_replay: t => replay(!!t.dataset.slow),
      talk_typeopen: () => typeOpen(true),
      talk_micfix: () => { try { EchoNative.openAppSettings(); } catch (e) {} },
      talk_zh: t => showZh(t),
      // 别的课：词卡、示范句是这门语言的话，不一定在课程的条目表里——say 的第 4 个参数让它照这门语言念（课程包里有配音放配音，没有用这门语言的声音）
      talk_word: t => { const c = C, w = c && c.npc.words[+t.dataset.i]; if (w && G.say && !c.holding) { stopPlayback(); stopReplay(); if (c.lang) G.say(w, 0, '', true); else G.say(w); } },
      talk_step: t => {   // 点一个小步骤：亮出示范句、读一遍
        const c = C, s = c && c.goal.steps[+t.dataset.i]; if (!s) return;
        if (sayJump(c, +t.dataset.i)) return;   // 开着「照着说」：卡片换到这一步，念卡片上那句
        const sm = t.querySelector('small'); if (sm && sm.hidden) { sm.hidden = false; countLog('chatHint'); }
        if (s.en && G.say && !c.holding) { stopPlayback(); stopReplay(); if (c.lang) G.say(s.en, 0, '', true); else G.say(s.en); }
      },
      // 照着说：听 / 慢、收起 / 打开、短一点 / 完整的、先说下一句、求助的话（d：go 换成求助的话或者换一句，back 回到这一步）
      talk_say: t => sayPlay(C, !!t.dataset.slow),
      talk_say_off: () => saySet(false), talk_say_on: () => saySet(true),
      talk_say_len: () => sayAct(S => { S.short = !S.short; }),
      talk_say_next: () => sayAct(saySkip),
      talk_say_sos: t => sayAct((S, c) => { S.help = t.dataset.d === 'back' ? -1 : (S.help + 1) % Math.max(1, helpLines().length); }),
      talk_adv: () => { end('back'); if (G.goHome) G.goHome('mon'); },
      talk_privacy: () => privacySheet(), talk_safety: () => safetyDoc(), talk_hc_ok: () => helpOk(), talk_recheck: () => askAgain(),
      talk_forget: () => { state().mem = {}; G.save(); G.toast(tx('tk.forgot')); },
      talk_concerns: () => concernSheet(false),
      talk_ack: t => { if (t.dataset.w != null) { if (window.EchoLegend) EchoLegend.worrySeen(+t.dataset.w); concernSheet(true); return; } const r = state().log.find(x => x.t === +t.dataset.t); if (r) { r.seen = 1; G.save(); } concernSheet(true); },
      // 云端模式：举报一句 AI 的话（带上它和前面最多 7 句）/ 评语；被服务器挡住时状态行下面的按钮
      talk_report: t => { const c = C, k = +t.dataset.k; if (!c || !ACC() || !(k >= 0)) return; ACC().reportSheet(repOf(c, c.turns.slice(Math.max(0, k - 7), k + 1))); },
      talk_report_eval: () => {
        const c = C, ev = c && c.rec && c.rec.eval; if (!ev || !ACC()) return;
        const said = [ev.praise].concat((ev.tips || []).map(x => x.better)).filter(Boolean).join(' ');
        if (said) ACC().reportSheet(repOf(c, c.turns.slice(-7).concat([{ who: 'npc', text: said }])));
      },
      talk_fix: t => { const c = C, w = t.dataset.w; if (!c || !ACC()) return; const npc = c.npc; close(); if (w === 'quota') { if (ACC().packSheet) ACC().packSheet(); else ACC().memberSheet(); } else ACC().fix(w, () => open(npc)); },
    };
  }
  const repOf = (c, turns) => ({ npc: c.npc.id, quest: c.npc.quest || null, turns: turns.map(x => ({ who: x.who, text: x.text })) });
  // 原生的异步方法（iPhone 的订阅 / 通过 Apple 登录，account.js 用）：编号和回调表和连阿里云的共用一套（window.__echoNative）。
  // → Promise<{ type: 'ok' / 'fail' / 'timeout', data: JSON 文字 }>；ms 不给 = 一直等（苹果的确认框）
  function nativeCall(m, args, ms) {
    return new Promise(res => {
      const N = window.EchoNative, id = ++nid;
      if (!N || typeof N[m] !== 'function') { res({ type: 'fail', data: '{"error":"nonative"}' }); return; }
      const tm = ms ? setTimeout(() => { delete NWS[id]; res({ type: 'timeout', data: '{"error":"timeout"}' }); }, ms) : 0;
      NWS[id] = (type, data) => { clearTimeout(tm); delete NWS[id]; res({ type, data: data || '' }); };
      try { N[m].apply(N, [id].concat(args || [])); } catch (e) { clearTimeout(tm); delete NWS[id]; res({ type: 'fail', data: JSON.stringify({ error: 'nonative', message: String(e && e.message) }) }); }
    });
  }
  window.EchoTalk = {
    init, homeHTML, open, openPerson, openQuest, quests, questFor, openScene, sceneOk, sceneLook, leftSec, blocked, errText: errTxt, cloudSR,
    // 外面问这个都是为了摆聊天的入口：这里没开聊天就是空的。shutTalk 没开的那句话（开着是 ''）；young 18 岁以下或者没确认成年
    relayUrl: () => (shutWhy('talk') ? '' : relayUrl()), shutTalk: () => { const w = shutWhy('talk'); return w ? shutTx(w) : ''; }, young, listenOnce, aiTip, placeJudge, genQuiz, genOk, cloudTTS, speechLang, keyTest, get AI_LABEL() { return aiLabel(); }, stopListen: (hard, cancel) => SR.stop && SR.stop(hard === true, cancel === true),
    today, endIfOpen, concerns, isOpen: () => !!C, lastErr: () => LASTERR, NEED, cfg: CFG, nativeCall,
    // iPhone 的本机识别：口语题现在会不会先用它、最近一次 / 最近 20 次识别的计时（只在内存里）、给设置页 / 小检查 / 周报的话
    localSR, level: micLevel, micOff, lastSpeech: () => (SRLOG.length ? Object.assign({}, SRLOG[SRLOG.length - 1]) : null), speechLog: () => SRLOG.map(x => Object.assign({}, x)),
    // 测试用：装成 iPhone 上「麦克风开着、一点声音都不送」（截掉 AudioWorklet 送来的声音；重开麦克风是新的一份，不受影响）
    _micMute: n => { [LM, MIC].forEach(m => { if (!m.node) return; const f = m.node.port.onmessage; m.node.port.onmessage = n ? e => { if (m === MIC && MIC.on && MIC.got < n) f(e); } : null; }); },
    // 测试用：换采样率（滤波 + 取样）和「有没有人说话」这两个纯函数
    noise: () => (VMLAST && VMLAST.floor() != null ? { floor: VMLAST.floor(), noisy: VMLAST.noisy() } : null),   // 最近一次听的时候周围有多吵；没听过 = null
    _to16: to16, _voiceMeter: voiceMeter,
    // game.js 打完分告诉这里用了第几种听法（0 = 第一种）、得了几分：角标上看得到「几种听法」有没有帮上忙
    srPick: (k, score) => { const r = SRLOG[SRLOG.length - 1]; if (r && r.nalt && (r.pickS == null || score > r.pickS)) { r.pick = k; r.pickS = score; } },
    speechState: () => (NSP.st ? Object.assign({ off: NSP.off }, NSP.st) : { off: NSP.off, has: nspHas() }), speechRefresh: nspRefresh, srText,
    // 别的语言的课：换上这门课的聊天角色（game.js 的 courseUse，课程的 TALK）
    useNpcs: o => { if (o && o.list && o.byId) NPCS = o; },
    // 测试用：照着说的卡片现在是什么样（没有卡片是 null）
    _say: () => (C && C.say ? sayState(C) : null),
    // 现在学的这门课能不能和岛民聊（英语课一直 true；别的课看服务器会不会，TALK.md §4）：game.js 的学习锁、每日任务、单元上的「聊这个单元」问它；
    // langAsk() 重新问一次网页版的中转服务（返回 Promise，问完了 langOk() 才是新的）
    langOk: () => !langOff(), langAsk: () => relayAsk(),
    // 第二轮（TALK.md）：别的课里支线委托开不开（world.js 的 QL() 问；给了 id = 这一条在课程包里有没有）、口语题的 AI 发音点评出不出（game.js 的 aiTip 问）。
    // 英语课都是 true
    questOk: id => { try { return questOk(id); } catch (e) { return false; } }, tipOk: () => { try { return tipOk(); } catch (e) { return false; } },
    // 让人多用 AI（2026-12-21）：上完课去用一用（useInfo 今天有没有、openUse 开聊）、今天的话题（topicToday、openTopic）、
    // 首页摆不摆（canTry）、服务器认不认那几句（useOk）、家长页的成绩单（recent）和这一周新用上的词（wordsSince）
    useInfo, openUse, topicToday, openTopic, canTry, useOk, recent, wordsSince, TOPIC,
    // 测试用：别的课里一张词卡在一句话里说到了没有（变绿、成绩单用的同一个判断）
    _wordHit: (w, text, lang) => wordHit(w, text, lang, lang === 'es'),
  };
})();
