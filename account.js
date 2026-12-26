// 云端模式（公开版）：window.EchoCloud（开关和服务器地址）+ window.EchoAccount（账号、额度、会员、家长同意、举报、删号）。
// 接口合同在 cloud/API.md（一个字不差地照着写）；服务器在 cloud/。
//
// 什么时候是云端模式（EchoCloud.on）：打包时给了服务器地址——iPhone 版 make-config.mjs 的 ECHO_CLOUD_URL → BuildConfig.cloudUrl →
// GameViewController 启动对象 window.__ECHO_BOOT.cloudUrl；测试和网页版也可以用网址 ?cloud=<地址>（记进 localStorage['echo-cloud-url']，
// ?cloud=off 清掉）。没有地址就一切照旧：家庭版打包的密钥、销售版家长粘贴的密钥、网页版的家庭中转服务。
//
// 规矩（2026-11-20 老板：「客户不该看到粘贴密钥，我们管密钥，他们登录、每天几分钟免费 AI、买会员」）：
// - 先看这里开没开（2026-12-25，美国的规矩）：打开 App 问一次 GET /v1/health（什么都不带，同意以前也问），答案只放在手里。没问到 = 当关着：
//   不摆 AI 的按钮，也不弹登录。13 岁以下全世界都关：没有聊天、没有登录的门、没有买东西的门，声音不出手机。见「这里开了什么」那一段。
//   先后：开没开（shut）→ 同意 → 登录 → 次数。别的文件问 EchoAccount.shut / whoBody / adultOk / shutText，变了听 echo-open 事件
// - 不登录也能玩：冒险、闯关、复习都不要账号；只有 AI（聊天、口语自动打分、检测里的口语判分）要。第一次用 AI 又没登录时，
//   弹一张友好的「登录，每天免费用 n 分钟 AI」，不报错（ask / nudge）；口语题这时走「AI 用不了」那条路（先跳过、放进复习）。
// - 登录用的会话令牌存在 localStorage['echo-cloud-token']（不进存档 S：存档会导出、分享、备份）；钥匙串那一格是 AI 密钥的，不占用。
//   GET /v1/me 的结果缓存在 localStorage['echo-cloud-me']（没有令牌），首页 / 聊天页的「还剩几分钟」读它，额度的数字一律照服务器的。
// - 年龄段：登录的时候带上（who），服务器建账号当场写好。账号只能改小；13–17 改成 18+ 只有苹果确认过才行（putAge 带 how:'apple'）。
//   「请家长同意」那几页（家长邮箱 → 邮件）第一版先藏起来，走不到；美国以外要开的时候接着做（final.md 的 E 包）。
// - 买会员（只有 iPhone：EchoNative.iapProducts 在）：服务器给的 iapToken → iapBuy → 交易的 JWS 交给 POST /v1/iap/apple →
//   **服务器说存好了（200）才 iapFinish**；每次打开 App、每次登录先 iapPending（逐笔交服务器、存好再 finish）再 iapCurrent（交服务器核对）；
//   echo-iap 事件（续费、退款、到期、换方案）同样交服务器、存好再 finish；退款原生还会自己补查（听漏了的），见 refunded。安卓还没有结算：只显示方案和额度、说「很快就能买」，没有买的按钮。
// - AI 加时包（2026-12-21 老板定，消耗型内购，60 / 200 分钟，不过期）：会员页下面一块；当天的聊天时间用完了服务器接着从加时包扣（cloud/API.md §6），
//   余额在 GET /v1/me 的 quota.bank。买的流程和会员一样（iapBuy → POST /v1/iap/apple → 200 或 409 iap_owned 才 iapFinish）。
//   加时包全世界只卖给成年人（adultOk）。13–17 岁和还没确认成年的，时间用完了只有一句话，不提明天、不提买；不做倒计时提醒买、不在对战和上课中途弹。
//   关着的地方只藏「买」：付过钱的人还看得到到期日、分钟数、管理订阅、恢复购买、删账号。
// - 举报（聊天里每句 AI 的话、评语页）→ POST /v1/report；删号（设置里，确认两次）→ DELETE /v1/me，手机里的进度留着。
(function () {
  'use strict';
  const W = window;
  const LS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k) || ''; if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { return ''; } return ''; };
  // 新教学（teach/app.js）还没同意：true。教学没开（家庭版、老的公开版）永远是 false
  const held = () => { try { return !!(W.EchoTeach && W.EchoTeach.held && W.EchoTeach.held()); } catch (e) { return false; } };

  // ---------- 开关和地址 ----------
  const okUrl = u => /^https:\/\/[A-Za-z0-9.-]+(:\d{1,5})?(\/[A-Za-z0-9._~\/-]*)?$/.test(u) || /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?(\/[A-Za-z0-9._~\/-]*)?$/.test(u);
  const normUrl = u => String(u || '').trim().replace(/\/+$/, '').replace(/\/v1$/, '');
  function pickUrl() {
    try {
      const q = new URLSearchParams(location.search);
      if (q.has('cloud')) { const v = normUrl(q.get('cloud')); LS('echo-cloud-url', v && okUrl(v) ? v : null); }
    } catch (e) { /* 没有网址参数 */ }
    const boot = W.__ECHO_BOOT || {};
    for (const u of [boot.cloudUrl, W.ECHO_CLOUD_URL, LS('echo-cloud-url')]) { const v = normUrl(u); if (v && okUrl(v)) return v; }
    return '';
  }
  const BASE = pickUrl();
  const CLOUD = W.EchoCloud = Object.freeze({ on: !!BASE, url: BASE, api: BASE ? BASE + '/v1' : '', ws: BASE ? BASE.replace(/^http/, 'ws') + '/v1' : '' });

  // ---------- 界面文字（键前缀 ac.）----------
  const I18N = W.EchoI18n;
  const t = (k, p) => (I18N ? I18N.t(k, p) : k), h = (k, p) => (I18N ? I18N.h(k, p) : k);
  if (I18N) I18N.add({
    zh: {
      // 登录
      'ac.in.h': '登录，每天免费用 {n} 分钟 AI', 'ac.in.h.again': '请重新登录',
      'ac.in.p': '和岛民聊天、口语自动打分要用 AI。登录一个账号，每天送 {n} 分钟 AI 聊天；不登录也能玩冒险、闯关和复习。',
      'ac.in.p.again': '登录已经过期了（或者在别的地方退出了）。重新登录就能接着用 AI。',
 'ac.in.apple': ' 通过 Apple 登录', 'ac.in.or': '或者用邮箱',
      'ac.in.email.ph': '邮箱地址', 'ac.in.send': '发送验证码', 'ac.in.sent': '6 位验证码已经发到 {email}，10 分钟内有效。',
      'ac.in.code.ph': '6 位验证码', 'ac.in.go': '登录', 'ac.in.change': '换个邮箱 / 重新发送',
      'ac.in.legal': '登录就表示同意下面两份文件：', 'ac.in.later': '以后再说', 'ac.wait': '请稍等……',
      'ac.in.bad.email': '这个邮箱地址好像不对', 'ac.in.bad.code': '验证码不对，再看一下邮件', 'ac.in.expired': '验证码过期了，请重新发送',
      'ac.in.rate': '试得太多了，过一会儿再来', 'ac.in.net': '连不上服务器，检查一下网络', 'ac.in.noemail': '现在发不了邮件，请稍后再试',
      'ac.in.apple.fail': 'Apple 登录没成功，再试一次或者用邮箱', 'ac.in.ok': '登录好了！', 'ac.in.ok.new': '账号建好了，欢迎！',
      // 年龄段
      'ac.age.h': '谁在用这个账号？', 'ac.age.p': '请选年龄段。我们只记年龄段，不记生日。',
      'ac.age.btn': '选年龄段', 'ac.age.child': '13 岁以下','ac.age.teen': '13–17 岁', 'ac.age.adult': '18 岁及以上',
      'ac.age.note': '选好以后不能自己改大。',
      // 家长同意
      'ac.c.h': '先请家长同意', 'ac.c.p': '和岛民语音聊天之前，要请爸爸妈妈同意。写下家长的邮箱，我们发一封信，家长在信里按「我同意」就可以了。',
      'ac.c.ph': '家长的邮箱', 'ac.c.send': '发给家长', 'ac.c.sent': '已经发到 {email}。',
      'ac.c.wait': '请家长打开邮件，按「我同意」。同意以后这里会自动更新。', 'ac.c.check': '家长已经同意了', 'ac.c.again': '换个邮箱 / 再发一次',
      'ac.c.not': '还没收到同意。请家长看一下邮件（也看看垃圾邮件）。', 'ac.c.ok': '家长同意了，可以和岛民聊天了！',
      'ac.c.bad': '这个邮箱不行（不能和账号的邮箱一样）', 'ac.c.revoked': '家长撤回过同意，要再请家长同意一次。', 'ac.c.other': '不用 AI 也能玩冒险、闯关和复习。',
      // 额度
      'ac.q.h': '今天的聊天时间用完了', 'ac.q.p': '{time} 又有了。想接着聊，可以买 AI 加时包，或者看看会员。', 'ac.q.p.m': '{time} 又有了。想接着聊，可以买 AI 加时包。',
 'ac.q.p.time': '{time} 又有了。',
      'ac.q.member': '👑 看看会员', 'ac.ok': '好的', 'ac.close': '关闭', 'ac.cancel': '取消',
      // 聊天
      'ac.t.left': '🤖 AI 今天还剩 {n} 分钟', 'ac.t.secs': '🤖 AI 还剩 {n} 秒', 'ac.t.warn': '⏳ 还剩 {n} 秒，准备和 TA 说再见吧',
      'ac.t.warn.s': '⏳ 这段聊天还剩 {n} 秒，准备说再见吧', 'ac.t.out': '今天的聊天时间用完了。明天再来，或者买 AI 加时包接着聊。', 'ac.t.out.m': '今天的聊天时间用完了。明天再来，或者看看会员。',
      'ac.t.report': '举报这句话', 'ac.t.report.eval': '⚑ 举报这段评语',
      // 出错 / 提示条
      'ac.err.signin': '要先登录才能用 AI', 'ac.err.consent': '要先请家长同意，才能和岛民语音聊天', 'ac.err.quota': '今天的聊天时间用完了，明天再来吧！',
      'ac.btn.signin': '登录', 'ac.btn.consent': '请家长同意', 'ac.btn.member': '👑 会员',
      'ac.fail.signin': '🔑 登录以后，AI 才能给你的口语打分', 'ac.fail.quota': '⏳ 今天的免费 AI 用完了，明天再来',
      'ac.bar.signin': '🔑 还没登录：口语没法自动打分', 'ac.bar.quota': '⏳ 今天的免费 AI 用完了', 'ac.chk.nokey': '（还没登录）',
      'ac.net.account': '登录账号和查看会员信息需要联网。',
      'ac.env.signin': '⚠️ 口语自动打分：登录以后才能用',
      // 学习锁、周报

      'ac.rp.ex.nosign': '没登录 AI 账号', 'ac.rp.ex.consent': '等家长同意',
      // 会员
      'ac.m.h': '👑 会员',
      'ac.plan.free': '免费版', 'ac.plan.monthly': '月度会员', 'ac.plan.yearly': '年度会员',
      'ac.m.until': '有效到 {d}', 'ac.m.grace': '扣费没成功，宽限到 {d}；请在 App Store 里更新付款方式', 'ac.m.expired': '会员已经到期', 'ac.m.revoked': '订阅已经退款',
      'ac.m.left': '今天 AI 聊天还剩 {n} 分钟，{time} 重置', 'ac.m.asr': '口语打分今天还能用 {n} 次',
      'ac.m.signin': '先登录，才能看会员和买会员。', 'ac.m.loading': '正在读取价格……', 'ac.m.noprod': '暂时读不到会员的价格，稍后再试。',
      'ac.m.buy': '订阅', 'ac.m.cur': '正在用', 'ac.m.trial.btn': '免费试用 {d}', 'ac.m.trial.then': '试用结束后 {price} {per}，可以随时取消',
      'ac.m.daily': '每天聊天 {n} 分钟', 'ac.m.bank': 'AI 加时包还剩 {n} 分钟', 'ac.m.owed': '退款扣回了加时包，还差 {n} 分钟，下次买的时候先抵掉',
      'ac.per.month': '每月', 'ac.per.year': '每年', 'ac.per.week': '每周', 'ac.per.day': '每天', 'ac.per.months': '每 {n} 个月', 'ac.per.years': '每 {n} 年', 'ac.per.weeks': '每 {n} 周', 'ac.per.days': '每 {n} 天',
      'ac.dur.month': '{n} 个月', 'ac.dur.year': '{n} 年', 'ac.dur.week': '{n} 周', 'ac.dur.day': '{n} 天',
      'ac.m.restore': '恢复购买', 'ac.m.manage': '管理订阅',
      'ac.m.legal': '订阅会自动续期，直到你取消。费用从 Apple 账户扣；当期结束前至少 24 小时在 iPhone「设置 → 你的名字 → 订阅」里取消，就不会再续费。',
      'ac.m.terms': '📄 使用条款', 'ac.m.privacy': '📄 隐私政策',
      'ac.m.nopay': '这台设备不允许购买（可能是「屏幕使用时间」关掉了 App 内购买）。',
      'ac.m.soon': '这个版本里不能买会员。每天的免费 AI 照常能用。',
      'ac.buy.why': '购买会员', 'ac.buy.ok': '🎉 会员开通了！', 'ac.buy.pending': '等批准（家人共享的「询问购买」）或者付款处理好以后就会开通。',
      'ac.buy.later': '买好了，正在和服务器核对，稍后会自动开通。', 'ac.buy.owned': '这个订阅已经绑在另一个回声岛账号上了。',
      'ac.buy.e.disabled': '这台设备不允许购买', 'ac.buy.e.busy': '上一笔还没完成', 'ac.buy.e.network': '连不上 App Store，稍后再试', 'ac.buy.e.other': '没买成，稍后再试',
      'ac.d.again': '账号还没删，请重新登录再删。',
      'ac.buy.assigned': '这是另一个游戏账号买的，已经记到那个账号上了。',
      'ac.buy.changed': '账号或购买条件变了，已停止购买。',
      'ac.rs.owner': '请登录购买时用的游戏账号再恢复。',
      'ac.rs.retry': '恢复失败，请稍后再试。',
      'ac.rs.network': '连不上网络，请检查后再试。', 'ac.rs.cancel': '已取消恢复购买。', 'ac.rs.busy': '服务器忙，请稍后再恢复。',
      'ac.pk.available': '抵扣后，加时包可用 {n} 分钟。',
      'ac.in.unavailable': '邮箱登录暂时用不了',
      'ac.update': '请更新 App',
      'ac.rs.ok': '恢复好了', 'ac.rs.none': '没找到可以恢复的会员',
      'ac.iap.purchase': '👑 会员开通了', 'ac.iap.renewal': '👑 会员已经续期', 'ac.iap.revoked': '订阅已经退款，现在是免费版', 'ac.iap.expired': '会员到期了，现在是免费版', 'ac.iap.upgraded': '👑 会员方案换好了',
      // AI 加时包（不写模型和公司的名字）
      'ac.pk.h': '⏱️ AI 加时包', 'ac.pk.p': '买一次就有，不过期。今天的聊天时间用完了，会接着用加时包。', 'ac.pk.keep': '加时包记在账号上，换手机登录同一个账号照样在。',
      'ac.pk.name': '{n} 分钟', 'ac.pk.line': '多 {n} 分钟聊天，不过期', 'ac.pk.buy': '购买',
      'ac.pk.more': '⏱️ 加时', 'ac.pk.why': '买 AI 加时包',
      'ac.pk.ok': '🎉 多了 {n} 分钟聊天时间！', 'ac.pk.owned': '这笔加时包已经记在另一个回声岛账号上了。', 'ac.pk.got': '⏱️ AI 加时包到账了', 'ac.pk.refund': 'AI 加时包已经退款',
      'ac.s.bank': '加时包 {n} 分钟',
      // 账号
      'ac.a.h': '👤 账号', 'ac.a.email': '邮箱：{e}', 'ac.a.apple': '通过 Apple 登录', 'ac.a.none': '还没登录。不登录也能玩，只是不能用 AI。',
      'ac.a.age': '年龄段：{a}', 'ac.a.age.none': '还没选', 'ac.a.consent': '家长同意：{s}',
      'ac.cs.none': '还没有', 'ac.cs.pending': '等家长按同意', 'ac.cs.granted': '已同意', 'ac.cs.revoked': '已撤回',
      'ac.a.signout': '退出登录', 'ac.a.delete': '删除账号', 'ac.out.ok': '已经退出登录',
      'ac.set.row': '👤 账号和会员', 'ac.set.in': '已登录 · {plan}', 'ac.set.out': '还没登录', 'ac.set.btn': '打开',
      // 删号
      'ac.d.h': '删除账号',
      'ac.d.p': '<li>服务器上这个账号的东西会马上删掉：账号、登录、每天用了多少 AI、举报过的话、没用完的加时包。删了不能恢复。加时包的购买编号会留着，但不写是谁买的，免得同一笔算两次。数据库的备份最多 30 天后被盖掉。</li><li>这台设备里的游戏进度<b>不会</b>删，还留着（要删可以在设置里清空进度，或者卸载 App）。</li><li>App Store 的订阅<b>不会</b>自动取消：请到 iPhone「设置 → 你的名字 → 订阅」里取消。</li>',
      'ac.d.go': '继续', 'ac.d.h2': '真的要删除吗？', 'ac.d.p2': '这一步不能撤销。', 'ac.d.final': '永久删除账号',
      'ac.d.done': '账号已经删除。游戏进度还在这台设备上。', 'ac.d.sub': '如果买过会员，记得到 App Store 取消订阅。', 'ac.d.fail': '没删成，检查网络后再试',
      // 举报
      'ac.r.h': '⚑ 举报', 'ac.r.p': '觉得 AI 说的话不对劲？告诉我们，我们会检查。这几句聊天会发给我们，保留 90 天。',
      'ac.r.rude': '不礼貌', 'ac.r.scary': '吓人', 'ac.r.wrong': '说错了', 'ac.r.personal': '问我的个人信息', 'ac.r.other': '别的',
      'ac.r.note.ph': '想说的话（可以不写）', 'ac.r.send': '发送', 'ac.r.ok': '谢谢！我们收到了。', 'ac.r.fail': '没发出去，稍后再试',
      // 首页聊天那一栏
      'ac.s.signin': '✨ 登录，每天免费用 {n} 分钟 AI 聊天', 'ac.s.left': '🤖 今天 AI 聊天还剩 {n} 分钟',
      'ac.s.age': '👤 先选一下年龄段', 'ac.s.account': '👤 账号',
      // 首次设置向导（云端模式代替「粘贴 AI 密钥」那一页）
      'ac.su.tab': 'AI 账号', 'ac.su.title': 'AI 和账号',
      'ac.su.p1': '和岛民用英语聊天、给口语打分，是由<b>人工智能（AI）</b>完成的。AI 生成的内容在 App 里都标着「AI 生成」。',
      // 别的语言的课（i18n.js 的 variant）：不写是哪门语言（这门语言的聊天服务器会不会，向导这时还不知道）
      'ac.su.p1.c': '和岛民聊天、给口语打分，是由<b>人工智能（AI）</b>完成的。AI 生成的内容在 App 里都标着「AI 生成」。',
      'ac.su.p2': '<b>登录一个账号</b>（邮箱验证码，或者通过 Apple 登录），每天免费用 {n} 分钟 AI 聊天；想多用可以买会员。',
      'ac.su.p3': '现在登录、以后再登录都可以。不登录也能玩冒险、闯关和复习，只是不能用 AI。',

      'ac.su.signin': '现在登录', 'ac.su.done': '✅ 已登录：{who}', 'ac.su.sum': '🤖 AI 账号：{v}', 'ac.su.sum.in': '已登录', 'ac.su.sum.out': '还没登录（以后在设置里登录）',
      'ac.su.pr.1.kid': '孩子的存档、昵称、家人设置<b>只存在这台手机里</b>，开发者收不到。',
      'ac.su.pr.2.kid': '孩子说的话只留在这台手机里。',
      'ac.su.pr.2.open': '聊天和联网打分时，你的声音、说的话和昵称会经过回声岛的服务器交给谷歌（Gemini API）处理。谷歌会短时间缓存，最多两天；为了查有没有被滥用，再保存 55 天，也用来改进它自己查滥用的工具；不拿去训练它别的 AI 模型。我们不存录音，不做声纹。回声岛的服务器会记账号信息和每天用了多少 AI，不存聊天记录和录音（你举报的那几句留 90 天）。',


      'ac.su.pr.4.kid': '随时可以在设置里清空进度，或者卸载 App 删掉这台设备里的全部数据。',
      'ac.su.pr.4': '随时可以在设置里退出登录、删除账号、清空进度，或者卸载 App 删掉这台设备里的全部数据。',
      'ac.su.kid.ok': '我是孩子的父母（或其他监护人），已经读过隐私说明。', 'ac.su.kid.under': '不同意的话请不要继续。',
      'ac.su.who.kid.note': '给孩子用：下面几页请家长来填（说明、设备检查、家长密码、家庭定制）。',
      'ac.su.who.open.note': '青少年 / 成人自己学：不设家长密码，没有学习锁，也不限时。只要看 AI 和隐私说明、检查设备、登录 AI 账号（也可以以后再登录）。',
      'ac.su.kid.lead': '回声岛是一个练外语听说的软件：孩子要<b>开口说</b>才能让怪兽出招。下面几页请<b>家长</b>来设置，设置只存在这台手机里。',

      'ac.su.pin.p': '关学习锁、改冒险时间、从备份恢复……都要输这个 4 位数字密码。<b>别告诉孩子</b>，也别用 1234、1111、生日这种好猜的。',
      'ac.su.pin.done.p': '关学习锁、改冒险时间、从备份恢复……都要输它。以后要改：设置 → 🔒 家长设置 → 家长密码。忘了密码：先「💾 导出存档」（不用密码）→ {how} → 重新设置 →「从备份恢复」，进度不会丢。',
      'ac.su.pin.wipe': '清除这个 App 的数据', 'ac.su.pin.wipe.ios': '删掉这个 App 再重新安装（导出的文件别放在「回声岛」文件夹里）',
      'ac.su.dev.bad': '❌ 这台设备现在不合格：按上面的提示处理后点「重新检查」',
      // 家长须知（聊天页）
      'ac.pv.s2': '<li>聊天和联网打分时，你的声音、说的话和昵称会经过回声岛的服务器交给谷歌（Gemini API）处理。谷歌会短时间缓存，最多两天；为了查有没有被滥用，再保存 55 天，也用来改进它自己查滥用的工具；不拿去训练它别的 AI 模型。我们不存录音，不做声纹。回声岛的服务器<b>不保存</b>聊天记录和录音；只有在某句 AI 的话上按了「⚑ 举报」，那几句才会存 90 天给我们检查。</li>',

      'ac.pv.s5': '<li>聊天记录、岛民记住的小事<b>只存在这台设备里</b>（最近 30 段），卸载 App 就全部删掉。每天能用多少 AI 看账号的方案（「👑 会员」里写着）。</li>',
    },
    en: {
      'ac.in.h': 'Sign in for {n} free AI minutes every day', 'ac.in.h.again': 'Please sign in again',
      'ac.in.p': 'Chatting with islanders and automatic speaking scores use AI. Sign in to get {n} minutes of AI chat every day. You can play the adventure, levels and reviews without an account.',
      'ac.in.p.again': 'Your sign-in has expired (or you signed out somewhere else). Sign in again to keep using AI.',
 'ac.in.apple': ' Sign in with Apple', 'ac.in.or': 'or use your email',
      'ac.in.email.ph': 'Email address', 'ac.in.send': 'Send code', 'ac.in.sent': 'A 6-digit code was sent to {email}. It works for 10 minutes.',
      'ac.in.code.ph': '6-digit code', 'ac.in.go': 'Sign in', 'ac.in.change': 'Change email / send again',
      'ac.in.legal': 'By signing in you agree to these two documents:', 'ac.in.later': 'Not now', 'ac.wait': 'Please wait…',
      'ac.in.bad.email': 'That email address does not look right', 'ac.in.bad.code': 'That code is not right. Check the email again', 'ac.in.expired': 'The code has expired. Send a new one',
      'ac.in.rate': 'Too many tries. Wait a little, then try again', 'ac.in.net': 'Cannot reach the server. Check the internet connection', 'ac.in.noemail': 'Email cannot be sent right now. Try again later',
      'ac.in.apple.fail': 'Sign in with Apple did not work. Try again or use email', 'ac.in.ok': 'Signed in!', 'ac.in.ok.new': 'Account created. Welcome!',
      'ac.age.h': 'Who uses this account?', 'ac.age.p': 'Choose an age group. We only keep the age group, never a birthday.',
      'ac.age.btn': 'Choose', 'ac.age.child': 'Under 13','ac.age.teen': '13–17', 'ac.age.adult': '18 or older',
      'ac.age.note': 'Once chosen, the age group cannot be raised.',
      'ac.c.h': 'Ask a parent first', 'ac.c.p': 'Before you chat with islanders by voice, a parent needs to agree. Enter a parent\'s email: we will send a letter, and the parent just taps "I agree" in it.',
      'ac.c.ph': 'Parent\'s email', 'ac.c.send': 'Send to parent', 'ac.c.sent': 'Sent to {email}.',
      'ac.c.wait': 'Ask your parent to open the email and tap "I agree". This page updates by itself.', 'ac.c.check': 'My parent has agreed', 'ac.c.again': 'Change email / send again',
      'ac.c.not': 'No permission yet. Ask your parent to check their email (and the spam folder).', 'ac.c.ok': 'Your parent agreed. You can chat with the islanders now!',
      'ac.c.bad': 'That email does not work (it cannot be the account\'s own email)', 'ac.c.revoked': 'A parent withdrew permission. Ask them to agree again.', 'ac.c.other': 'You can still play the adventure, levels and reviews without AI.',
      'ac.q.h': 'Today\'s chat time is used up', 'ac.q.p': 'You get more at {time}. To keep chatting, get an AI time pack or see Membership.', 'ac.q.p.m': 'You get more at {time}. To keep chatting, get an AI time pack.',
 'ac.q.p.time': 'You get more at {time}.',
      'ac.q.member': '👑 See Membership', 'ac.ok': 'OK', 'ac.close': 'Close', 'ac.cancel': 'Cancel',
      'ac.t.left': { one: '🤖 AI left today: {n} min', other: '🤖 AI left today: {n} min' }, 'ac.t.secs': '🤖 AI left: {n} s', 'ac.t.warn': '⏳ {n} seconds left. Get ready to say goodbye',
      'ac.t.warn.s': '⏳ {n} seconds left in this chat. Get ready to say goodbye', 'ac.t.out': 'Today\'s chat time is used up. Come back tomorrow, or get an AI time pack to keep chatting.', 'ac.t.out.m': 'Today\'s chat time is used up. Come back tomorrow, or see Membership.',
      'ac.t.report': 'Report this message', 'ac.t.report.eval': '⚑ Report these comments',
      'ac.err.signin': 'Sign in first to use AI', 'ac.err.consent': 'A parent needs to agree before you can chat by voice', 'ac.err.quota': 'Today\'s chat time is used up. Come back tomorrow!',
      'ac.btn.signin': 'Sign in', 'ac.btn.consent': 'Ask a parent', 'ac.btn.member': '👑 Membership',
      'ac.fail.signin': '🔑 Sign in so the AI can score your speaking', 'ac.fail.quota': '⏳ Today\'s free AI is used up. Come back tomorrow',
      'ac.bar.signin': '🔑 Not signed in: no automatic speaking scores', 'ac.bar.quota': '⏳ Today\'s free AI is used up', 'ac.chk.nokey': '(not signed in)',
      'ac.net.account': 'Connect to the internet to sign in and view your membership.',
      'ac.env.signin': '⚠️ Automatic speaking score: sign in to use it',

      'ac.rp.ex.nosign': 'No AI account', 'ac.rp.ex.consent': 'Waiting for a parent',
      'ac.m.h': '👑 Membership',
      'ac.plan.free': 'Free', 'ac.plan.monthly': 'Monthly Membership', 'ac.plan.yearly': 'Yearly Membership',
      'ac.m.until': 'Active until {d}', 'ac.m.grace': 'Payment failed; grace period until {d}. Please update your payment method in the App Store', 'ac.m.expired': 'Membership has ended', 'ac.m.revoked': 'The subscription was refunded',
      'ac.m.left': { one: 'AI chat left today: {n} minute. Resets at {time}', other: 'AI chat left today: {n} minutes. Resets at {time}' }, 'ac.m.asr': 'Speaking scores left today: {n}',
      'ac.m.signin': 'Sign in first to see or buy Membership.', 'ac.m.loading': 'Loading prices…', 'ac.m.noprod': 'Cannot load prices right now. Try again later.',
      'ac.m.buy': 'Subscribe', 'ac.m.cur': 'Current plan', 'ac.m.trial.btn': 'Try free for {d}', 'ac.m.trial.then': 'Then {price} {per}. Cancel anytime',
      'ac.m.daily': { one: '{n} minute of chat every day', other: '{n} minutes of chat every day' }, 'ac.m.bank': { one: 'AI time pack left: {n} minute', other: 'AI time pack left: {n} minutes' },
      'ac.m.owed': { one: 'A refund took back time-pack minutes: {n} minute is still owed and comes off your next pack', other: 'A refund took back time-pack minutes: {n} minutes are still owed and come off your next pack' },
      'ac.per.month': 'per month', 'ac.per.year': 'per year', 'ac.per.week': 'per week', 'ac.per.day': 'per day', 'ac.per.months': 'every {n} months', 'ac.per.years': 'every {n} years', 'ac.per.weeks': 'every {n} weeks', 'ac.per.days': 'every {n} days',
      'ac.dur.month': { one: '{n} month', other: '{n} months' }, 'ac.dur.year': { one: '{n} year', other: '{n} years' }, 'ac.dur.week': { one: '{n} week', other: '{n} weeks' }, 'ac.dur.day': { one: '{n} day', other: '{n} days' },
      'ac.m.restore': 'Restore purchases', 'ac.m.manage': 'Manage subscription',
      'ac.m.legal': 'Subscriptions renew automatically until you cancel. Payment is charged to your Apple Account. To stop renewal, cancel at least 24 hours before the current period ends in Settings → your name → Subscriptions.',
      'ac.m.terms': '📄 Terms of Use', 'ac.m.privacy': '📄 Privacy Policy',
      'ac.m.nopay': 'This device does not allow purchases (Screen Time may have turned off in-app purchases).',
      'ac.m.soon': 'Membership cannot be bought in this version. Your free daily AI works as usual.',
      'ac.buy.why': 'Buy Membership', 'ac.buy.ok': '🎉 Membership is on!', 'ac.buy.pending': 'It will start once it is approved (Ask to Buy) or the payment goes through.',
      'ac.buy.later': 'Purchased. Checking with our server; it will switch on shortly.', 'ac.buy.owned': 'This subscription belongs to another Echo Island account.',
      'ac.buy.e.disabled': 'This device does not allow purchases', 'ac.buy.e.busy': 'The last purchase is not finished yet', 'ac.buy.e.network': 'Cannot reach the App Store. Try again later', 'ac.buy.e.other': 'The purchase did not go through. Try again later',
      'ac.d.again': 'Account still active. Sign in again to delete it.',
      'ac.buy.assigned': 'Another game account bought this. It was credited to that account.',
      'ac.buy.changed': 'Your account or purchase options changed. Purchase stopped.',
      'ac.rs.owner': 'Sign in to the game account you bought this with to restore it.',
      'ac.rs.retry': 'Could not restore. Try again later.',
      'ac.rs.network': 'Check your internet connection and try again.', 'ac.rs.cancel': 'Restore cancelled.', 'ac.rs.busy': 'The server is busy. Try restoring later.',
      'ac.pk.available': 'Time available after deductions: {n} min',
      'ac.in.unavailable': 'Email sign-in is temporarily unavailable',
      'ac.update': 'Please update the app',
      'ac.rs.ok': 'Restored', 'ac.rs.none': 'No membership to restore was found',
      'ac.iap.purchase': '👑 Membership is on', 'ac.iap.renewal': '👑 Membership renewed', 'ac.iap.revoked': 'The subscription was refunded. You are on the free plan now', 'ac.iap.expired': 'Membership has ended. You are on the free plan now', 'ac.iap.upgraded': '👑 Your plan has changed',
      'ac.pk.h': '⏱️ AI time packs', 'ac.pk.p': 'Buy once, never expires. When today\'s chat time is used up, chats go on using your time pack.', 'ac.pk.keep': 'Time packs stay with your account, even on a new phone.',
      'ac.pk.name': { one: '{n} minute', other: '{n} minutes' }, 'ac.pk.line': { one: '{n} more minute of chat, never expires', other: '{n} more minutes of chat, never expires' }, 'ac.pk.buy': 'Buy',
      'ac.pk.more': '⏱️ More time', 'ac.pk.why': 'Buy an AI time pack',
      'ac.pk.ok': { one: '🎉 {n} more minute of chat!', other: '🎉 {n} more minutes of chat!' }, 'ac.pk.owned': 'This time pack belongs to another Echo Island account.', 'ac.pk.got': '⏱️ Your AI time pack has arrived', 'ac.pk.refund': 'The AI time pack was refunded',
      'ac.s.bank': { one: 'time pack {n} min', other: 'time pack {n} min' },
      'ac.a.h': '👤 Account', 'ac.a.email': 'Email: {e}', 'ac.a.apple': 'Signed in with Apple', 'ac.a.none': 'Not signed in. You can still play, just without AI.',
      'ac.a.age': 'Age group: {a}', 'ac.a.age.none': 'not chosen', 'ac.a.consent': 'Parent permission: {s}',
      'ac.cs.none': 'not yet', 'ac.cs.pending': 'waiting for the parent', 'ac.cs.granted': 'given', 'ac.cs.revoked': 'withdrawn',
      'ac.a.signout': 'Sign out', 'ac.a.delete': 'Delete account', 'ac.out.ok': 'Signed out',
      'ac.set.row': '👤 Account & Membership', 'ac.set.in': 'Signed in · {plan}', 'ac.set.out': 'Not signed in', 'ac.set.btn': 'Open',
      'ac.d.h': 'Delete account',
      'ac.d.p': '<li>What our server holds for this account is deleted right away: the account, sign-ins, daily AI use, reported lines and unused time pack minutes. This can\'t be undone. The purchase number of a time pack stays, without your account, so that one purchase can\'t count twice. Database backups are overwritten within 30 days.</li><li>The game progress on this device is <b>not</b> deleted; it stays here (to remove it, clear progress in Settings or uninstall the app).</li><li>An App Store subscription is <b>not</b> cancelled automatically: cancel it in Settings → your name → Subscriptions.</li>',
      'ac.d.go': 'Continue', 'ac.d.h2': 'Really delete?', 'ac.d.p2': 'This cannot be undone.', 'ac.d.final': 'Delete permanently',
      'ac.d.done': 'Account deleted. Your game progress is still on this device.', 'ac.d.sub': 'If you bought Membership, remember to cancel the subscription in the App Store.', 'ac.d.fail': 'Could not delete. Check the connection and try again',
      'ac.r.h': '⚑ Report', 'ac.r.p': 'Did the AI say something wrong? Tell us and we will check it. These chat lines are sent to us and kept for 90 days.',
      'ac.r.rude': 'Rude', 'ac.r.scary': 'Scary', 'ac.r.wrong': 'Wrong', 'ac.r.personal': 'Asked for personal info', 'ac.r.other': 'Other',
      'ac.r.note.ph': 'Anything to add (optional)', 'ac.r.send': 'Send', 'ac.r.ok': 'Thank you! We got it.', 'ac.r.fail': 'Could not send. Try again later',
      'ac.s.signin': '✨ Sign in for {n} free minutes of AI chat every day', 'ac.s.left': { one: '🤖 AI chat left today: {n} minute', other: '🤖 AI chat left today: {n} minutes' },
      'ac.s.age': '👤 Choose your age group first', 'ac.s.account': '👤 Account',
      'ac.su.tab': 'AI account', 'ac.su.title': 'AI and your account',
      'ac.su.p1': 'Chatting with islanders in English and scoring speaking are done by <b>artificial intelligence (AI)</b>. AI-generated content is labelled "AI" in the app.',
      'ac.su.p1.c': 'Chatting with islanders and scoring speaking are done by <b>artificial intelligence (AI)</b>. AI-generated content is labelled "AI" in the app.',
      'ac.su.p2': '<b>Sign in</b> (email code or Sign in with Apple) to get {n} minutes of AI chat free every day; Membership gives you more.',
      'ac.su.p3': 'You can sign in now or later. Without an account you can still play the adventure, levels and reviews, just without AI.',

      'ac.su.signin': 'Sign in now', 'ac.su.done': '✅ Signed in: {who}', 'ac.su.sum': '🤖 AI account: {v}', 'ac.su.sum.in': 'signed in', 'ac.su.sum.out': 'not signed in (sign in later in Settings)',
      'ac.su.pr.1.kid': 'Your child\'s save, nickname and family settings are stored <b>only on this phone</b>. The developer cannot see them.',
      'ac.su.pr.2.kid': 'What your child says stays on this phone.',
      'ac.su.pr.2.open': 'When you chat or your speaking is checked online, your voice, the words and your nickname go through the Echo Island server to Google (Gemini API). Google caches them for a short time, up to two days, and keeps them for 55 days to detect misuse, which includes improving its own misuse detection. It does not use them to train its other AI models. We keep no recordings and make no voiceprint. The Echo Island server keeps your account details and how much AI you use each day. It does not keep chats or recordings, except lines you report, which are kept for 90 days.',


      'ac.su.pr.4.kid': 'At any time you can clear the progress in Settings, or uninstall the app to remove all data on this device.',
      'ac.su.pr.4': 'At any time you can sign out, delete the account or clear progress in Settings, or uninstall the app to remove all data on this device.',
      'ac.su.kid.ok': 'I am the child\'s parent (or other guardian), and I have read the privacy notice.', 'ac.su.kid.under': 'If you do not agree, please do not continue.',
      'ac.su.who.kid.note': 'For a child: a parent fills in the next pages (a notice, device check, parent PIN, family setup).',
      'ac.su.who.open.note': 'For a teenager or adult learning alone: no parent PIN, no study gate, no time limits. You only read the AI and privacy notes, check the device and sign in for AI (you can also sign in later).',
      'ac.su.kid.lead': 'Echo Island is an app for practising listening and speaking in a new language: your child has to <b>speak aloud</b> to make the monsters move. A <b>parent</b> should fill in the next pages. These settings stay on this phone.',

      'ac.su.pin.p': 'You need this 4-digit PIN to turn off the study gate, change adventure time, restore a backup and more. <b>Do not tell your child</b>, and do not use easy ones like 1234, 1111 or a birthday.',
      'ac.su.pin.done.p': 'You need it to turn off the study gate, change adventure time, restore a backup and more. To change it later: Settings → 🔒 Parent Settings → Parent PIN. Forgot the PIN? First "💾 Export save" (no PIN needed) → {how} → set up again → "Restore from backup". No progress is lost.',
      'ac.su.pin.wipe': 'clear this app\'s data', 'ac.su.pin.wipe.ios': 'delete this app and install it again (keep the exported file outside the Echo Island folder)',
      'ac.su.dev.bad': '❌ This device does not pass yet: follow the tips above, then tap "Check again"',
      'ac.pv.s2': '<li>When you chat or your speaking is checked online, your voice, the words and your nickname go through the Echo Island server to Google (Gemini API). Google caches them for a short time, up to two days, and keeps them for 55 days to detect misuse, which includes improving its own misuse detection. It does not use them to train its other AI models. We keep no recordings and make no voiceprint. The Echo Island server does <b>not keep</b> chats or recordings; only the few lines around a message someone reports with "⚑ Report" are kept for 90 days so we can check them.</li>',

      'ac.pv.s5': '<li>The chat log and the small things islanders remember are <b>kept only on this device</b> (the last 30 chats). Uninstalling the app deletes all of it. How much AI can be used each day depends on the account\'s plan (see "👑 Membership").</li>',
    },
  });

  // ---------- 状态 ----------
  // 测试里改短：EchoAccount.cfg（poll 家长同意多久查一次）
  const CFG = { http: 15000, poll: 5000, ws: 15000 };
  const FREE_MIN = 5;   // 只用在「登录送几分钟」的宣传句里（还没登录拿不到服务器的数）；登录以后一律显示 GET /v1/me 的数
  const MIN_START = 20; // 服务器 TALK_MIN_START_SEC 的默认值：今天剩的不到这么多秒，开聊会被 402 挡（API.md §8）
  const GATED = ['talk', 'place', 'steps'];
  const K = { tok: 'echo-cloud-token', me: 'echo-cloud-me', apple: 'echo-cloud-apple', pub: 'echo-cloud-pub', age: 'echo-cloud-age', seq: 'echo-cloud-seq', stop: 'echo-cloud-stop', tx: 'echo-cloud-tx', assigned: 'echo-cloud-assigned' };   // tx：苹果签的那一份交给过哪个账号了（lateTx）；age：换了人、账号还没跟着改成的那一档（whoTurn）；stop：苹果说是孩子、要停的那个账号的令牌，没网时留着，发到了就删
  let G = null;
  // prods：两种会员（iapProducts 里 kind monthly / yearly）；packs：AI 加时包（kind pack）；mfocus：会员页打开时滚到哪一块（'packs' = 加时包）
  const A = { me: null, at: 0, pend: null, pendF: '', nudged: false, again: false, form: { step: 'email', email: '', msg: '', busy: false }, prods: null, packs: null, prodErr: '', canPay: true, buying: false, poll: 0, mfocus: '', mscroll: false };
  try { A.me = JSON.parse(LS(K.me) || 'null'); } catch (e) { A.me = null; }
  try { A.pub = JSON.parse(LS(K.pub) || 'null'); } catch (e) { A.pub = null; }   // 服务器不用登录也给的那几样（GET /v1/health），见 askPub
  let loginSeq = CLOUD.on ? Number(LS(K.seq)) || 0 : 0;
  const token = () => (CLOUD.on ? LS(K.tok) : '');
  const signed = () => !!token();
  // 同一个账号重新登录、手机上换人，也要让上一轮的请求失效。
  const sessionStamp = () => ({ seq: loginSeq, tk: token(), id: A.me && A.me.id });
  const sameSession = s => s.seq === loginSeq && s.tk === token() && (!s.id || (A.me && A.me.id === s.id));
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nat = f => { try { return !!(W.EchoNative && typeof EchoNative[f] === 'function'); } catch (e) { return false; } };
  const diag = () => { try { return JSON.parse(EchoNative.diag() || '{}') || {}; } catch (e) { return {}; } };
  const ui = () => { try { return I18N ? I18N.server() : (G && G.S && G.S.settings.ui) || 'zh'; } catch (e) { return 'zh'; } };
  const loc = () => (I18N ? I18N.locale() : ui() === 'zh' ? 'zh-CN' : 'en-GB');
  const tz = () => -new Date().getTimezoneOffset();
  const kid = () => { try { return W.EchoWho ? W.EchoWho.child() : !!(G && G.kidMode && G.kidMode()); } catch (e) { return false; } };
  // 公开版按人分（who.js）。mixed()：'who' 手机上还没答过是谁 / 'low' 账号更小 / 'kid' 手机是孩子、账号是 13 岁以上 / 'left' 登出了、上一个是孩子账号 / '' 对得上。
  // 先看答没答过：没答过、账号又是 13 岁以上的，mix() 也说 kid
  const pubWho = () => { try { return !!(W.EchoWho && W.EchoWhoUI && W.EchoWho.pub()); } catch (e) { return false; } };
  const mixed = () => (!pubWho() ? '' : W.EchoWho.phone() === null ? 'who' : W.EchoWho.mix());
  const young = b => b === 'kid' || b === 'small';
  const toast = m => { try { if (G) G.toast(m); } catch (e) { /* 没启动 */ } };
  const parse = s => { try { return typeof s === 'string' ? JSON.parse(s) : s || {}; } catch (e) { return {}; } };
  const canIap = () => nat('iapProducts') && nat('iapBuy');
  const canApple = () => nat('appleSignIn') && diag().appleSignIn === true;
  const timeOf = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' }); };
  const dateOf = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString(loc()); };
  // 原生的异步方法（iPhone 才有的订阅、通过 Apple 登录）：编号和回调表在 talk.js（window.__echoNative）
  const native = (m, args, ms) => (W.EchoTalk && EchoTalk.nativeCall ? EchoTalk.nativeCall(m, args, ms) : Promise.resolve({ type: 'fail', data: '{"error":"nonative"}' }));

  // ---------- 这里开了什么（GET /v1/health 的 here / us；合同在 handoff/legal/us/final.md「接口」）----------
  // here：人在的地方；us：App Store 是美国的人用（在国外也算），两张里取更严的；away：连国家都看不出来、App Store 是别国的用这张（只有那时候才给）。每张：shut 哪种人关了哪些功能（'*' 全部）、why 为什么、
  //   adult 怎样才算成年（self 自己说就算 / apple 要苹果也这么说 / checked 要苹果说「已核对」）、ask 一打开就要问苹果。
  // 答案和 App Store 的国家都只放在手里，不写进手机。孩子全关是写死的，不看服务器怎么说
  const WHYS = ['age', 'ny', 'state'], LEVELS = ['self', 'apple', 'checked'], US = /^(USA|PRI|GUM|VIR|ASM|MNP|UMI)$/;   // 美国和它的属地
  const O = { here: null, us: null, away: null, sf: null, at: 0, busy: null, last: '', asked: false, asking: null, me: '' };   // sf：null 还没问到 / '' 不知道 / 'USA'；me：上一次问账号信息时带的是谁、哪国
  function ruleOf(j) {
    const s = j && typeof j === 'object' ? j.shut : null; if (!s || !Array.isArray(s.teen) || !Array.isArray(s.adult)) return null;
    const w = j.why || {};
    return { shut: { teen: s.teen.map(String), adult: s.adult.map(String) }, why: { teen: String(w.teen || ''), adult: String(w.adult || '') }, adult: LEVELS.includes(j.adult) ? j.adult : 'checked', ask: j.ask === true };
  }
  const inUs = () => US.test(O.sf || '');
  const rules = () => (!O.here || O.sf === null ? null : inUs() && O.us ? [O.here, O.us] : O.sf && !inUs() && O.away ? [O.away] : [O.here]);
  const level = () => { const r = rules(); return r ? LEVELS[Math.max(inUs() ? 1 : 0, ...r.map(x => LEVELS.indexOf(x.adult)))] : ''; };
  // 苹果这一次说的够不够这里的要求
  const sureOk = l => { const s = W.EchoWho && W.EchoWho.sure ? W.EchoWho.sure() : null; return !!s && s.cls === 'adult' && (l !== 'checked' || s.checked); };
  // 这里算不算确认过的成年人（记不记上次、加时包看它）。家庭版没有这一套：true
  function adultOk() {
    if (!CLOUD.on) return true;
    const l = level(); return !!l && !!W.EchoWho && W.EchoWho.aud() === 'adult' && (l === 'self' || sureOk(l));
  }
  const whoNow = () => (kid() ? 'child' : adultOk() ? 'adult' : 'teen');
  const whoBody = () => (CLOUD.on ? Object.assign({ who: whoNow() }, O.sf ? { sf: O.sf } : {}) : {});
  const whoQ = () => '?' + new URLSearchParams(whoBody());   // GET 的写在网址里
  // 登录时再告诉服务器：苹果刚确认过是成年人（停住的账号靠它恢复，见服务器的 pause.js）
  const sureBody = () => (whoNow() === 'adult' && sureOk('apple') ? { how: 'apple' } : {});
  const has = (r, a, f) => r.shut[a].includes('*') || r.shut[a].includes(f);
  // '' 开着；'age' / 'ny' / 'state' 关着；'ask' 还没问到（当关着）
  function shut(f) {
    if (!CLOUD.on) return '';
    if (kid()) return 'age';
    const rs = rules(); if (!rs) return 'ask';
    const a = whoNow(), r = rs.find(x => has(x, a, f));
    return !r ? '' : WHYS.includes(r.why[a]) ? r.why[a] : 'age';
  }
  const shutText = why => (why ? t('shut.' + (why === 'ask' || WHYS.includes(why) ? why : 'age')) : '');
  // 变了（问到了、换了人、苹果答了）：发 echo-open，摆着 AI 按钮的页面自己重画；首页、红条在 changed 里
  function opened() {
    if (!CLOUD.on) return;
    const k = JSON.stringify([whoNow(), rules() && rules().map(r => r.shut), W.EchoWho && W.EchoWho.phone()]); if (k === O.last) return;
    O.last = k;
    if (signed() && O.me && O.me !== whoQ()) refresh();   // 能用哪几样、卖不卖加时包，服务器是按那时候的人和地方答的：变了再问一次
    try { W.dispatchEvent(new Event('echo-open')); } catch (e) { /* 老浏览器 */ }
    changed();
  }
  const storefront = () => (nat('storefront') ? native('storefront', [], 4000).then(r => { if (r.type !== 'ok') return null; const c = String(parse(r.data).code || ''); return /^[A-Z]{3}$/.test(c) ? c : ''; }) : Promise.resolve(''));
  // 登录时一起交给服务器：苹果签的「这个 Apple 账户装了这个 App」，家长在苹果那边撤回同意时认得出是谁。拿不到照样登录
  const appTx = () => (nat('appTransaction') ? native('appTransaction', [], 6000).then(r => { const j = r.type === 'ok' ? parse(r.data).jws : ''; return j ? { appTx: String(j) } : {}; }) : Promise.resolve({}));

  // ---------- 苹果给的年龄段（plan.md 第 5 节）----------
  // 能不能问（iPhone、系统 26 起、包带了权限）。不能问的手机：美国算没确认成年，别处自己说就算
  const canAge = () => nat('ageRange') && diag().ageRange === true;
  // 问一次，结果交给 who.js（只会变小，不写进记录）。不肯给、问不到不算错，按没确认。说是孩子的：登录着的账号当场停掉
  function askAge() {
    if (O.asking) return O.asking;
    const stamp = sessionStamp();
    return O.asking = native('ageRange', [], 120000).then(r => {
      if (!sameSession(stamp)) return { cls: 'none', checked: false };
      O.asking = null; O.asked = true;
      const d = r.type === 'ok' ? parse(r.data) : {}, cls = /^(child|teen|adult)$/.test(d.cls) ? d.cls : 'none';
      if (W.EchoWho) W.EchoWho.store(cls, { checked: d.checked === true });
      if (cls === 'child') stopAccount(); else if (cls === 'adult') accUp();
      opened();
      return { cls, checked: d.checked === true };
    });
  }
  // 是不是手机的主人（面容、开机密码）
  function owner() {
    const stamp = sessionStamp();
    return nat('confirmOwner') ? native('confirmOwner', [], 120000).then(r => sameSession(stamp) && r.type === 'ok' && parse(r.data).ok === true) : Promise.resolve(false);
  }
  // 打开时要不要马上问：这个地方写着要（ask）、系统说这个人要按地区规定来（required，只看不弹）、以前给过 18+ 而这里要靠它（不会再弹）。先答完「谁来学」
  async function ageAtOpen() {
    if (O.asked || O.asking || !rules() || !pubWho() || !W.EchoWho.phone() || !canAge()) return;
    if (!rules().some(r => r.ask) && !(level() !== 'self' && W.EchoWho.shared() === 'adult')) {
      const stamp = sessionStamp(), r = await native('ageRange', ['look'], 10000);
      if (!sameSession(stamp) || r.type !== 'ok' || parse(r.data).required !== true) return;
    }
    if (!O.asked && !O.asking) await askAge();
  }
  // 这里要苹果点头、这次打开还没问过：点了要 AI 的东西先问一次
  const ageFirst = () => !O.asked && pubWho() && !kid() && !!rules() && level() !== 'self' && canAge();
  // 「用苹果确认年龄」：只给自己选了 18 岁以上、这里还没确认成、确认了又真有用的人看（纽约确认了也一样关着，不给）
  const canConfirm = () => pubWho() && W.EchoWho.phone() === 'adult' && !kid() && !adultOk() && !!rules() && level() !== 'self' && canAge() &&
    !((W.EchoWho.sure() || {}).cls === 'adult' && !W.EchoWho.needs('adult')) && !rules().some(r => has(r, 'adult', 'talk'));
  function confirmAge(then) {
    const go = () => { if (then) then(); };
    if (W.EchoWho.needs('adult')) { if (G) G.closeModal(); W.EchoWhoUI.pick('adult', go, go); return; }   // 苹果以前说过更小的：三道锁
    askAge().then(go);
  }
  // 苹果说是孩子：服务器上的账号停掉，这台手机退出登录。没网就把令牌留在旁边，连上了再发，别的什么都不用它做
  function stops() {
    const raw = LS(K.stop); if (!raw) return [];
    const list = parse(raw);
    return Array.isArray(list) ? list : [{ tk: raw }];   // 旧版只存了当时的令牌
  }
  function keepStops(list) { LS(K.stop, list.length ? JSON.stringify(list) : null); }
  function stopAccount() {
    const item = sessionStamp(); if (!item.tk) return;
    keepStops(stops().concat(item));
    clearLocal(); A.again = false; pausedSheet(); retryStops();
  }
  // 只用待办自己的令牌，回包也只处理那一条，不能动后来登录的人。
  const stopping = new Set();
  async function retryStops() {
    for (const item of stops()) {
      if (!item || !item.tk || stopping.has(item.tk) || !stops().some(x => x.tk === item.tk && x.seq === item.seq)) continue;
      stopping.add(item.tk);
      const r = await call('POST', '/me/pause', { why: 'store_child' }, { pub: true, tk: item.tk });
      stopping.delete(item.tk);
      if (r.ok || [401, 403, 404].includes(r.status)) {
        keepStops(stops().filter(x => x.tk !== item.tk || x.seq !== item.seq || x.id !== item.id));
      }
    }
  }
  function pausedSheet() {
    if (!G) return;
    G.openModal('<div class="ac" id="ac-paused"><div class="big">✉️</div><p>' + h('shut.paused') + '</p><div class="row"><button class="btn" data-act="close" data-focus>' + h('ac.ok') + '</button></div></div>');
  }
  // 账号写着 13–17、手机上是 18 岁以上、苹果也说 18 岁以上：把账号改过来（在美国，没确认以前登录的都先记成 13–17）
  function accUp() { if (signed() && A.me && A.me.ageGroup === 'teen' && pubWho() && W.EchoWho.phone() === 'adult') putAge('adult'); }

  // 关着、还没问到的地方：一句话。看不出哪个州、没网的可以再查一次；付过钱的告诉他钱和分钟都在，给他去管的门
  function shutSheet(f, then) {
    if (then !== undefined) { A.pend = then || null; A.pendF = f || ''; }
    f = f || 'talk';
    const why = shut(f === 'buy' ? 'talk' : f) || 'age', again = why === 'ask' || why === 'state', paidUp = why !== 'ask' && hasPaid();
    G.openModal('<div class="ac" id="ac-shut" data-f="' + esc(f) + '" data-why="' + why + '"><div class="big">🏝️</div><p id="ac-shut-p">' + esc(f === 'buy' && why === 'ask' ? t('ac.net.account') : shutText(why)) + '</p>' + (paidUp ? '<p class="tip">' + h('shut.payer') + '</p>' : '') +
      (canConfirm() ? '<button class="btn wide" data-act="ac_confirm">' + h('shut.apple') + '</button>' : '') +
      (again ? '<button class="btn wide" data-act="ac_again">' + h('shut.again') + '</button>' : '') +
      '<div class="row">' + (paidUp ? '<button class="btn ghost" data-act="ac_account">' + h('ac.s.account') + '</button>' : '') + '<button class="btn' + (again || canConfirm() ? ' ghost' : '') + '" data-act="close" data-focus>' + h('ac.ok') + '</button></div></div>');
  }
  // 「再查一次」「用苹果确认年龄」做完：开了就接着做原来的事，还关着就重画这一页
  function shutAgain() {
    const el = $('#ac-shut'); if (!el) return;
    const f = el.dataset.f; if (kid()) { A.pend = null; G.closeModal(); return; }
    if (f === 'buy' ? !rules() : shut(f)) shutSheet(f); else proceed();
  }
  // 先看这里开没开：没问到的再问一次，要苹果点头的问一次。开着 → true；关着就出那一页 → false（teach/start.js 用；then：再查一次以后开了，接着做什么）
  // f：上面那几样功能，或者 'buy'（登录、会员那一页：13 岁以上哪里都能进，问到了就行）
  async function openFor(f, then) {
    if (!CLOUD.on) return true;
    if (!kid() && !rules()) await askPub(true);
    if (ageFirst()) await askAge();
    if (f === 'buy' ? !kid() && rules() : !shut(f)) return true;
    shutSheet(f, then || null); return false;
  }

  // ---------- 调服务器 ----------
  // → { ok, status, json, text, why }；why：signin（401）/ quota（402）/ consent（403）/ busy（429、503 provider / unavailable、500）/ network（连不上）/ offline
  const whyOf = (st, j) => { const e = j && j.error; return e === 'auth' ? 'signin' : e === 'quota' ? 'quota' : e === 'consent' ? 'consent' : e === 'rate' || e === 'provider' || e === 'unavailable' || e === 'server' ? 'busy' : 'network'; };   // 服务器答了 503 / 500：是它那边的事，不算没网
  // 孩子（全世界）：登录着的老账号也不拿它发任何东西；只有退出、停号、删号、付过钱的人自己点的「恢复」「管理」那几样（o.pub）能出去
  async function call(method, path, body, o) {
    o = o || {};
    if (!CLOUD.on) return { ok: false, status: 0, json: null, text: 'no cloud', why: 'network' };
    // 新教学里还没同意（EchoTeach.held）：一个请求都不发。只有打开时那一次 GET /health（o.pub，什么都不带）例外
    if ((held() || kid()) && !o.pub) return { ok: false, status: 0, json: null, text: 'held', why: 'held' };
    const stamp = sessionStamp(), tk = o.tk || stamp.tk, h = {};
    if (!o.noAuth) {
      if (!tk) return { ok: false, status: 401, json: { error: 'auth', reason: 'token' }, text: '{"error":"auth","reason":"token"}', why: 'signin' };
      h.Authorization = 'Bearer ' + tk;
    }
    if (body !== undefined) h['Content-Type'] = 'application/json';
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), o.ms || CFG.http);
    let r, text = '';
    try { r = await fetch(CLOUD.api + path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined, signal: ctl.signal }); text = await r.text(); }
    catch (e) { if (o.tk || path === '/health' || sameSession(stamp)) return { ok: false, status: 0, json: null, text: String((e && e.message) || e), why: navigator.onLine === false ? 'offline' : 'network' }; }
    finally { clearTimeout(tm); }
    if (o.tk) return { ok: r.ok, status: r.status };
    let json = null; try { json = JSON.parse(text); } catch (e) { json = null; }
    const me = json && (path === '/iap/apple' ? json.me : path.split('?')[0] === '/me' ? json : null);
    if (path !== '/health' && (!sameSession(stamp) || (stamp.id && me && me.id && stamp.id !== me.id))) {
      return { ok: false, status: 0, stale: true, why: 'signin', text: '' };
    }
    const res = { ok: r.ok, status: r.status, json, text };
    if (!r.ok) {
      res.why = whyOf(r.status, json);
      if (r.status === 401 && !o.noAuth && tk === token()) lost();
      if (r.status === 402 && json) noteQuota(json.meter);
      if (r.status === 403 && json && json.error === 'consent') refresh();
      if (r.status === 403 && json && (json.why === 'closed' || json.error === 'closed')) { res.why = 'closed'; if (Date.now() - O.at > 15000) askPub(true); }   // 人换了地方：手里那份旧了，再问一次
      if (r.status === 403 && json && (json.why === 'paused' || json.error === 'paused')) { res.why = 'paused'; if (tk && tk === token()) { clearLocal(); A.again = false; } pausedSheet(); }
    } else if (json && json.quota && json.quota.meter) noteLeft(json.quota.meter, json.quota.left);
    return res;
  }
  // talk.js 的 relayPost 在云端模式下走这里（/asr、/tip、/tts、/zh、/steps、/place、/gen）：→ { ok, status, text, why }
  // 这里关着的不发出去；发出去的每一个都带上是谁（who）和 App Store 的国家（sf），服务器还要再挡一遍
  async function post(path, body, ms) {
    const f = (/^\/([a-z]+)/.exec(path) || [])[1] || '';
    if (shut(f)) return { ok: false, status: 403, text: '{"error":"closed"}', why: 'closed' };
    const r = await call('POST', path, Object.assign({}, body, whoBody()), { ms }); return { ok: r.ok, status: r.status, text: r.text, why: r.why };
  }

  // ---------- 账号缓存 ----------
  function setMe(me) {
    if (!me || typeof me !== 'object') return;
    // 年龄段空着的老账号：服务器按孩子算，什么都用不了，也不许再补上（建账号的时候当场就写了）。当没登录
    if (pubWho() && !me.ageGroup) { clearLocal(); A.again = false; return; }
    if (me.updateRequired && !(A.me && A.me.updateRequired)) toast(t('ac.update'));
    A.me = me; A.at = Date.now();
    LS(K.me, JSON.stringify(me));
    changed();
  }
  // 账号变了（登录、退出、额度、方案）：首页重画、红条重算，再发一个 echo-account 事件（向导开着就重画那一页）
  let homeLate = null;
  function homeNow() {   // 弹窗开着就等它关了再画（不然首页上还是问到以前的样子）
    const m = $('#modal');
    if (m.hidden) { if (G && G.renderHome && !$('#home').hidden) G.renderHome(); return; }
    if (homeLate) return;
    homeLate = new MutationObserver(() => { if (!m.hidden) return; homeLate.disconnect(); homeLate = null; try { homeNow(); } catch (e) { /* 下次回首页再画 */ } });
    homeLate.observe(m, { attributes: true, attributeFilter: ['hidden'] });
  }
  function changed() {
    try { homeNow(); } catch (e) { /* 还没启动 */ }
    try { if (G && G.refreshBars) G.refreshBars(); } catch (e) { /* 还没启动 */ }
    try { W.dispatchEvent(new CustomEvent('echo-account')); } catch (e) { /* 老浏览器 */ }
  }
  let refreshing = null;
  // hand：付过钱的人自己点的「恢复」「管理」（孩子的手机上也要能点）
  function refresh(hand) {
    if (!signed()) return Promise.resolve(null);
    if (refreshing) return refreshing;
    const stamp = sessionStamp();
    O.me = whoQ();
    refreshing = call('GET', '/me' + O.me, undefined, { pub: hand === true }).then(r => { if (!sameSession(stamp)) return null; refreshing = null; if (r.ok && r.json) setMe(r.json); if (r.ok && signed() && O.me !== whoQ()) refresh(); return r.ok ? A.me : null; }, () => { if (sameSession(stamp)) refreshing = null; return null; });
    return refreshing;
  }
  // 会员到期那一刻过了、App 一直没关：续费的那声通知苹果有时候不送来（iOS 27 模拟器上 7 次漏 2 次），服务器那边也可能还没收到，
  // 付了钱的人会看到「会员已经到期」。所以回到前台、或者刚从服务器拿到「到期了」的时候，自己向苹果核对一遍（10 分钟最多一次；退了款的不查）
  let dueAt = 0;
  function renewCheck() {
    if (document.hidden || A.reconciling || !CLOUD.on || !A.booted || !signed() || !canIap() || held()) return;
    const s = (A.me && A.me.subscription) || {}, end = Date.parse(s.expiresAt || ''), now = Date.now();
    if (!/^(active|grace|expired)$/.test(s.state || '') || (s.state !== 'grace' && !(end <= now)) || Math.abs(now - dueAt) < 600000) return;
    dueAt = now; reconcile();
  }
  document.addEventListener('visibilitychange', renewCheck);
  W.addEventListener('echo-account', renewCheck);
  // 令牌没用了（401）：本机清掉，下次用 AI 时请他重新登录
  function lost() { clearLocal(); A.again = true; }
  function nextLogin() {
    LS(K.seq, String(++loginSeq)); LS(K.age, null); LS(K.assigned, null);
    refreshing = null; O.asking = null; A.reconciling = false; A.rep = null;
    A.form = { step: 'email', email: '', msg: '', busy: false };
    clearInterval(A.poll); A.poll = 0;
  }
  function clearLocal() { nextLogin(); A.pend = null; A.pendF = ''; LS(K.tok, null); LS(K.tx, null); LS(K.me, null); LS(K.apple, null); A.me = null; A.at = 0; A.prods = null; A.packs = null; changed(); }
  // 服务器说用完了（402）。聊天：当天的和加时包都没了（服务器两样都没了才回 quota）
  function noteQuota(meter) {
    const q = A.me && A.me.quota; if (!q) return;
    if (meter === 'talk' && q.talk) { q.talk.leftSec = 0; if (q.bank) { q.bank.leftSec = 0; q.bank.leftMin = 0; } } else if (q[meter]) q[meter].left = 0;
    LS(K.me, JSON.stringify(A.me)); changed();
  }
  function noteLeft(meter, left) { const q = A.me && A.me.quota; if (!q || !q[meter] || typeof left !== 'number') return; q[meter].left = left; LS(K.me, JSON.stringify(A.me)); }
  // 今天聊天还剩几秒（以服务器为准，手机时钟可能不准）；不知道 = null
  function talkLeft() {
    const q = A.me && A.me.quota; if (!q || !q.talk) return null;
    return Math.max(0, q.talk.leftSec | 0);
  }
  // AI 加时包还剩几秒（GET /v1/me 的 quota.bank，API.md §6）：当天的用完了服务器接着扣它。老服务器没有这个字段 = 0
  function bankLeft() { const b = A.me && A.me.quota && A.me.quota.bank; return b ? Math.max(0, b.leftSec | 0) : 0; }
  // 服务器卖哪几包（GET /v1/me 的 packs：产品 id + 分钟）；老服务器没有 = 不卖，会员页不出加时包那一块
  const packList = () => (A.me && Array.isArray(A.me.packs) ? A.me.packs.filter(x => x && x.productId && x.min > 0) : []);
  const packMin = id => { const x = packList().find(p => p.productId === id); return x ? x.min | 0 : 0; };
  // 这一笔是加时包（消耗型）：原生给的 type，或者是服务器卖的那几个产品 id
  const isPack = tx => !!tx && (tx.type === 'Consumable' || !!packMin(tx.productId));
  // 这台设备买得了加时包（iPhone、服务器卖）
  const packsOn = () => canIap() && packList().length > 0;
  // 服务器能不能识别 / 合成这门语言（GET /v1/me 的 speechLangs，API.md §4）：老服务器没有这个字段、还没拿到账号信息 = 只当英语能用
  // 没登录、或者缓存的账号信息还是老服务器给的（没有这个字段）：看 GET /v1/health 给的那一份（askPub，2026-11-21）——
  // 不然没登录的人在别的课里看到的是「这门语言的 AI 聊天还在做」、口语题只能跳过，其实只差登录
  const langList = k => (A.me && Array.isArray(A.me[k]) ? A.me[k] : A.pub && Array.isArray(A.pub[k]) ? A.pub[k] : []);
  // 打开 App 问一次：什么都不带（没有参数、没有令牌），同意以前也问——这是同意以前唯一的一个请求。会说哪几种话记在手机里；这里开了什么只放在手里。
  // again：问到过也再问（再查一次、连上网了、人换了地方）
  function askPub(again) {
    if (!CLOUD.on) return Promise.resolve();
    if (O.busy) return O.busy;
    if (O.here && again !== true) return Promise.resolve();
    return O.busy = Promise.all([call('GET', '/health', undefined, { noAuth: true, ms: 8000, pub: true }), storefront()]).then(([r, code]) => {
      O.busy = null; O.sf = code || '';
      if (r.ok && r.json) {
        const ok = v => (Array.isArray(v) ? v.map(String).filter(x => /^[a-z]{2,3}$/.test(x)).slice(0, 12) : null);
        const pub = { speechLangs: ok(r.json.speechLangs), talkLangs: ok(r.json.talkLangs), questLangs: ok(r.json.questLangs), tipLangs: ok(r.json.tipLangs), talkUse: r.json.talkUse === true }, before = JSON.stringify(A.pub);
        A.pub = pub; LS(K.pub, JSON.stringify(pub));
        O.here = ruleOf(r.json.here); O.us = ruleOf(r.json.us); O.away = ruleOf(r.json.away); O.at = Date.now();
        if (JSON.stringify(pub) !== before) changed();
      }
      opened(); ageAtOpen();
      return !!(r.ok && r.json && code !== null && rules());   // 本次没查到，不能沿用旧地区规则付款。
    }, () => { O.busy = null; });
  }
  const speechLang = c => langList('speechLangs').includes(String(c || ''));
  // 服务器会不会用这门语言和岛民聊天（GET /v1/me 的 talkLangs，tools/course/TALK.md §3）：英语一直会；
  // 老服务器没有这个字段、还没拿到账号信息（没登录）= 只会英语，别的课照旧写「这门语言的 AI 聊天还在做」
  const talkLang = c => { const l = String(c || ''); return l === 'en' || langList('talkLangs').includes(l); };
  // 第二轮（TALK.md「第二轮」B / C）：服务器会不会用这门语言做支线委托（questLangs）、口语题的 AI 发音点评（tipLangs）——
  // 和 talkLangs 一样的规矩：英语一直会；老服务器没有这两个字段 = 只会英语（别的课里委托人头上没有「?」、没有点评，和以前一样）
  const questLang = c => { const l = String(c || ''); return l === 'en' || langList('questLangs').includes(l); };
  const tipLang = c => { const l = String(c || ''); return l === 'en' || langList('tipLangs').includes(l); };
  // 服务器认不认「上完课去用一用」的聊天（GET /v1/me、/v1/health 的 talkUse，2026-12-21）：老服务器没有 = 不认，talk.js 就不发那几句
  const talkUse = () => !!((A.me && A.me.talkUse === true) || (A.pub && A.pub.talkUse === true));
  // 写着「声音和文字交给谁处理」的那几句现在只有一份，写的是谷歌（2026-12-25）：服务器没切到谷歌以前，这一版不能发。
  // 以后要换一家，先换字、setup.js 的 DOC_V 加一，再换服务器。aiK 留着给 talk.js 叫
  const aiK = k => k;
  const freeMin = () => FREE_MIN;
  const planName = me => t('ac.plan.' + (me && /^(monthly|yearly)$/.test(me.plan) ? me.plan : 'free'));

  // ---------- 用 AI 之前看一眼：'' 能用；mix 还没说过是谁 / shut 这里没开（孩子、关着的地方、还没问到）/ signin 没登录 / age 账号里的年龄段空着 / quota 今天聊天的时间用完了 ----------
  function need(f) {
    if (!CLOUD.on) return '';
    if (mixed() === 'who') return 'mix';
    if (kid() || (f && shut(f))) return 'shut';
    if (!signed()) return 'signin';
    const me = A.me; if (!me) return '';   // 还没拿到账号信息：让服务器说
    if (GATED.includes(f)) {
      if (!me.ageGroup) return 'age';
      if (me.features && me.features[f] === false) return 'shut';   // 服务器刚说这里关了，手里那份还是旧的
    }
    if (f === 'talk') { const l = talkLeft(); if (l != null && l + (adultOk() ? bankLeft() : 0) < MIN_START) return 'quota'; }   // 当天的 + 加时包加起来不够开一段（加时包只有确认过的成年人用得了）
    return '';
  }
  // 能用返回 true；不能用就弹对应的那一页（这里没开 / 登录 / 年龄段 / 时间用完），弄好了接着做 then
  function ask(f, then) {
    if (CLOUD.on && mixed() !== 'who' && !kid() && (ageFirst() || !rules())) { openFor(f, then).then(ok => { if (ok && ask(f, then) && then) then(); }); return false; }
    const w = need(f);
    if (!w) return true;
    A.pend = then || null; A.pendF = f || '';
    sheetFor(w);
    return false;
  }
  function sheetFor(w) {
    if (w === 'shut') shutSheet(A.pendF);
    else if (w === 'signin') signInSheet();
    else if (w === 'mix') { if (G) G.closeModal(); W.EchoWhoUI.mix(() => proceed(), () => { A.pend = null; A.pendF = ''; }); }
    else if (w === 'age') ageSheet();
    else if (w === 'quota') quotaSheet();
  }
  // 弄好了一步（登录 / 选了年龄段）：还差别的就接着弹，都好了就关掉、接着做原来要做的事
  function proceed() {
    const f = A.pendF;
    if (signed() && A.me && !A.me.ageGroup && !kid()) { ageSheet(); return; }   // 年龄段先问（哪个功能都要先知道）
    const w = f ? need(f) : '';
    if (w && w !== 'quota') { sheetFor(w); return; }
    const then = A.pend; A.pend = null; A.pendF = '';
    if (G) G.closeModal();
    changed();   // 弹窗开着时首页没重画：现在补上（「登录送 n 分钟」→「今天还剩 n 分钟」）
    if (w === 'quota') { quotaSheet(); return; }
    if (then) { const stamp = sessionStamp(); setTimeout(() => { if (sameSession(stamp)) then(); }, 60); }
  }
  // 第一次碰到要 AI 的口语题又没登录：弹一次「登录送 AI」（这次打开 App 只弹一次），题目这边照「AI 用不了」走
  // 孩子、这里没开、还没问到开没开：不弹
  function nudge() {
    if (!CLOUD.on || signed() || A.nudged || !G || held() || shut('asr')) return;   // 新教学里还没同意：不自己弹（弹出来也只会先走同意）
    A.nudged = true;
    if (!$('#modal').hidden) return;   // 已经有弹窗（家长密码、麦克风说明）：不叠
    A.pend = null; A.pendF = '';
    signInSheet();
  }

  // ---------- 登录 ----------
  // 13 岁以下没有登录的门，从哪里点来的都一样（FTC：不收孩子的邮箱）。还没问到这里开没开：先说这一句，不弹登录
  function signInSheet(remove) {
    if (kid()) return;
    if (!rules() || ageFirst()) {
      const stamp = sessionStamp();
      (rules() ? askAge() : askPub(true)).then(() => {
        // 重登前可能还要问地区和年龄，离开确认页就不再续删。
        if (!sameSession(stamp) || (remove && (!$('#ac-delete2') || $('#modal').hidden))) return;
        if (!rules() || kid()) shutSheet('talk'); else signInSheet(remove);
      });
      return;
    }
    // 新教学里还没同意（EchoTeach.held）：发邮箱给服务器、「通过 Apple 登录」把手机交给 Apple 都算出了这台手机——
    // 先走同意，同意以后 ensureAdult 自己再打开这一页
    if (held() && W.EchoTeach && W.EchoTeach.ensureAdult) { W.EchoTeach.ensureAdult(shut('asr') ? 'buy' : 'cloud', () => {}); return; }
    if (!$('#ac-signin')) A.form.remove = remove || null;
    const F = A.form, again = A.again, off = !!shut('talk');   // off：聊天在这里没开，不提每天送几分钟，只说登录了有什么用
    const apple = canApple();
    const form = F.step === 'code'
      ? '<p class="ac-small">' + h('ac.in.sent', { email: F.email }) + '</p>' +
        '<input id="ac-code" class="txt-in ac-in" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="' + h('ac.in.code.ph') + '">' +
        '<button class="btn" data-act="ac_verify"' + (F.busy ? ' disabled' : '') + '>' + h(F.busy ? 'ac.wait' : 'ac.in.go') + '</button>' +
        '<button class="link" data-act="ac_change">' + h('ac.in.change') + '</button>'
      : '<input id="ac-email" class="txt-in ac-in" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="' + h('ac.in.email.ph') + '" value="' + esc(F.email) + '">' +
        '<button class="btn" data-act="ac_send"' + (F.busy ? ' disabled' : '') + '>' + h(F.busy ? 'ac.wait' : 'ac.in.send') + '</button>';
    G.openModal('<div class="ac" id="ac-signin"><div class="big">✨</div><h2>' + (again ? h('ac.in.h.again') : off ? h('ac.btn.signin') : h('ac.in.h', { n: freeMin() })) + '</h2>' +
      '<p>' + (F.remove ? h('ac.d.again') + ' ' + h('ac.d.p2') : off ? h('shut.signin') : again ? h('ac.in.p.again') : h('ac.in.p', { n: freeMin() })) + '</p>' +
      (apple ? '<button class="btn ac-apple" data-act="ac_apple"' + (F.busy ? ' disabled' : '') + '><span aria-hidden="true"></span>' + h('ac.in.apple') + '</button><p class="ac-or">' + h('ac.in.or') + '</p>' : '') +
      '<div class="ac-form">' + form + '</div>' +
      '<p class="ac-msg" id="ac-msg">' + esc(F.msg) + '</p>' +
      legalLinks('ac.in.legal') +
      '<div class="row"><button class="btn ghost" data-act="close">' + h('ac.in.later') + '</button></div></div>');
    const f = $(F.step === 'code' ? '#ac-code' : '#ac-email'); if (f) setTimeout(() => { try { f.focus({ preventScroll: true }); } catch (e) { /* 忽略 */ } }, 80);
  }
  const legalLinks = (lead, safe) => '<p class="ac-legal">' + (lead ? h(lead) + ' ' : '') + '<button class="link" data-act="suDoc" data-doc="terms">' + h('ac.m.terms') + '</button> <button class="link" data-act="suDoc" data-doc="privacy">' + h('ac.m.privacy') + '</button>' + (safe ? ' <button class="link" data-act="suDoc" data-doc="safety">' + h('su.doc.safety') + '</button>' : '') + '</p>';
  function formMsg(m) { A.form.msg = m || ''; const el = $('#ac-msg'); if (el) el.textContent = A.form.msg; }
  async function sendCode() {
    if (kid()) return;
    const F = A.form, inp = $('#ac-email'), email = String(inp ? inp.value : F.email).trim();
    F.email = email;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { formMsg(t('ac.in.bad.email')); return; }
    F.busy = true; F.msg = ''; signInSheet();
    const r = await call('POST', '/auth/email/start', Object.assign({ email, ui: ui() }, whoBody()), { noAuth: true });
    if (r.stale || F !== A.form) return;
    F.busy = false;
    if (r.ok) { F.step = 'code'; F.msg = ''; }
    else F.msg = r.why === 'closed' ? shutText('age') : t(r.status === 400 ? 'ac.in.bad.email' : r.status === 429 ? 'ac.in.rate' : r.status === 503 ? 'ac.in.unavailable' : 'ac.in.net');
    if ($('#ac-signin')) signInSheet();
  }
  // 停住的账号，苹果那次说的是孩子：苹果确认是成年人就能恢复。这次打开还没问过苹果的问一次，他再登录时就带上了
  const unpause = r => { if (r.why === 'paused' && r.json && r.json.reason === 'store_child' && pubWho() && canAge() && !O.asked) askAge(); };
  async function verify() {
    const F = A.form, inp = $('#ac-code'), code = String(inp ? inp.value : '').replace(/\D/g, '');
    if (code.length !== 6) { formMsg(t('ac.in.bad.code')); return; }
    F.busy = true; F.msg = ''; signInSheet();
    const seq = loginSeq, receipt = await appTx(); if (seq !== loginSeq) return;
    const r = await call('POST', '/auth/email/verify', Object.assign({ email: F.email, code, tzOffsetMin: tz(), ui: ui() }, whoBody(), sureBody(), receipt), { noAuth: true });
    if (seq !== loginSeq) return;
    F.busy = false;
    if (r.ok && r.json && r.json.token) { await session(r.json, receipt); return; }
    F.msg = r.why === 'closed' ? shutText('age') : r.why === 'paused' ? '' : t(r.status === 401 ? (r.json && r.json.reason === 'expired' ? 'ac.in.expired' : 'ac.in.bad.code') : r.status === 429 ? 'ac.in.rate' : 'ac.in.net');
    if (r.json && r.json.reason === 'expired') F.step = 'email';
    if (r.why === 'paused') { F.step = 'email'; unpause(r); }
    if ($('#ac-signin')) signInSheet();
  }
  // 通过 Apple 登录：网页生成随机的 nonce 原文，原生把它的 SHA-256 放进请求；原文和身份令牌一起交给服务器（API.md §3）
  async function appleIn() {
    const F = A.form; if (F.busy) return;
    if (held() || kid()) { signInSheet(); return; }   // 还没同意：不叫原生的 Apple 登录
    const b = new Uint8Array(24); crypto.getRandomValues(b);
    const nonce = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
    F.busy = true; F.msg = ''; signInSheet();
    const seq = loginSeq;
    const r = await native('appleSignIn', [nonce], 0);
    if (seq !== loginSeq) return;
    const d = parse(r.data);
    if (r.type !== 'ok' || d.cancelled || !d.identityToken) { F.busy = false; F.msg = r.type === 'ok' ? '' : t('ac.in.apple.fail'); if ($('#ac-signin')) signInSheet(); return; }
    const receipt = await appTx(); if (seq !== loginSeq) return;
    const res = await call('POST', '/auth/apple', Object.assign({ identityToken: d.identityToken, nonce, authorizationCode: d.authorizationCode || undefined, tzOffsetMin: tz(), ui: ui() }, whoBody(), sureBody(), receipt), { noAuth: true });
    if (seq !== loginSeq) return;
    F.busy = false;
    if (res.ok && res.json && res.json.token) { if (d.user) LS(K.apple, String(d.user).slice(0, 200)); await session(res.json, receipt); return; }
    F.msg = res.why === 'closed' ? shutText('age') : res.why === 'paused' ? '' : t(res.status === 429 ? 'ac.in.rate' : res.status === 0 ? 'ac.in.net' : 'ac.in.apple.fail');
    unpause(res);
    if ($('#ac-signin')) signInSheet();
  }
  // 登录成功：存令牌和账号，先把没交给服务器的交易补上（iapPending），再接着做原来要做的事
  async function session(j, receipt) {
    const remove = A.form.remove && $('#ac-signin') && !$('#modal').hidden && A.form.remove === (j.me && j.me.id);
    if (signed()) call('POST', '/auth/signout', {}, { pub: true });   // 换账号：原来那个先退出（令牌这一刻就读走了，不用等）
    nextLogin(); LS(K.tok, j.token); A.again = false;
    O.me = whoQ(); setMe(j.me); LS(K.tx, receipt.appTx && j.me && j.me.appReceipt !== false ? j.me.id : null);
    // 同一账号经苹果确认成年后已恢复，旧停号请求不能再发。
    if (signed() && j.me && j.me.id && sureBody().how === 'apple') keepStops(stops().filter(x => x.id !== j.me.id));
    if (remove && signed()) { deleting = sessionStamp(); deleteSheet(2); await deleteGo(); return; }
    toast(t(j.created ? 'ac.in.ok.new' : 'ac.in.ok'));
    reconcile();
    // 刚登录：账号写的是 13 岁以下（以前留下的），先出那一页说清楚。账号写着 13–17、手机是 18 岁以上：苹果确认过的才跟着改，没有就按小的算，不问
    const m = mixed(), drop = () => { A.pend = null; A.pendF = ''; };
    if (!A.me) { if (G) G.closeModal(); drop(); return; }
    if (A.me.ageGroup && m && m !== 'left') { if (G) G.closeModal(); W.EchoWhoUI.mix(() => proceed(), drop); return; }
    if (((W.EchoWho && W.EchoWho.sure && W.EchoWho.sure()) || {}).cls === 'adult') accUp();
    proceed();
  }
  async function signOut() {
    const leaving = signed() && call('POST', '/auth/signout', {}, { pub: true });
    clearLocal(); A.again = false;
    const seq = loginSeq; await leaving; if (seq !== loginSeq) return;
    toast(t('ac.out.ok'));
  }

  // ---------- 年龄段 ----------
  // 公开版不问：建账号的时候，服务器把手机上答过的那个当场写上。这三个按钮只有别的版本才有
  function ageSheet() {
    if (pubWho()) { clearLocal(); A.again = false; signInSheet(); return; }   // 手机里存的还是年龄段空着的老账号
    G.openModal('<div class="ac" id="ac-age"><div class="big">👤</div><h2>' + h('ac.age.h') + '</h2><p>' + h('ac.age.p') + '</p>' +
      '<div class="ac-ages">' + ['child', 'teen', 'adult'].map(a => '<button class="btn ghost" data-act="ac_age" data-v="' + a + '">' + h('ac.age.' + a) + '</button>').join('') + '</div>' +
      '<p class="ac-small">' + h('ac.age.note') + '</p><p class="ac-msg" id="ac-msg"></p>' +
      '<div class="row"><button class="btn ghost" data-act="close">' + h('ac.in.later') + '</button></div></div>');
  }
  // 把年龄段写进账号；写好了是 true。服务器只许改小；13–17 改成 18+ 要写明是苹果确认的（how），没确认就不发。空着的随便填
  // was：上次苹果确认过、当时没连上的（follow）
  async function putAge(a, was) {
    if (!/^(child|teen|adult)$/.test(a) || !signed()) return false;
    const yes = was === true || ((W.EchoWho && W.EchoWho.sure && W.EchoWho.sure()) || {}).cls === 'adult';
    if (a === 'adult' && !yes && A.me && A.me.ageGroup) return false;
    const r = await call('PATCH', '/me', Object.assign({ ageGroup: a }, a === 'adult' && yes ? { how: 'apple', who: 'adult' } : {}, O.sf ? { sf: O.sf } : {}));
    if (r.ok && r.json) { LS(K.age, null); setMe(r.json); return true; }
    return false;
  }
  async function setAge(a) {
    if (!/^(child|teen|adult)$/.test(a)) return;
    if (await putAge(a)) { proceed(); return; }
    const m = $('#ac-msg'); if (m) m.textContent = t('ac.in.net');
  }
  // 在这台手机上换了人（设置里「谁在学」、那几页）：账号跟不跟着改（方案 §2.2）
  //   18 岁以上改成 13–17：跟着改小。13–17 改成 18 岁以上（三道锁都过了）：带上「苹果确认的」跟着改。没连上就记着，下次连上再改
  //   孩子改成 13 岁以上：账号写着 13 岁以下的不动，出那一页说清楚
  //   改成孩子：账号不动（一改就改不回来），AI、登录、买东西都关了；设置里接着出那一页（game.js 的 whoPick）
  let whoWas = null;
  function turn() {
    if (!pubWho()) return;
    const p = W.EchoWho.phone(), was = whoWas; whoWas = p;
    if (p === was) return;
    if (was) { A.pend = null; A.pendF = ''; }
    nextLogin();
    const stamp = sessionStamp();
    if (p && was && stamp.tk) setTimeout(() => { if (sameSession(stamp)) whoTurn(p); }, 0);
  }
  function whoTurn(p) {
    if (!A.me || !A.me.ageGroup) return;
    const acc = A.me.ageGroup; if (young(p) || acc === p) return;
    if (acc !== 'child') { if (p === 'teen' || (W.EchoWho.sure() || {}).cls === 'adult') { LS(K.age, JSON.stringify({ seq: loginSeq, id: A.me.id, age: p })); follow(); } return; }
    if (mixed() === 'low' && !W.EchoWhoUI.isOpen()) W.EchoWhoUI.mix(() => {}, () => {});
  }
  // 上次没改成的（没网、那时候还没同意）：现在补上。手机后来又换了人就不改了。旧版没记账号的待办不能替别人补交
  function follow() {
    const k = LS(K.age); if (!k) return;
    const item = parse(k), a = item && item.age;
    if (!item || item.seq !== loginSeq || !item.id || !A.me || item.id !== A.me.id || !pubWho() || a !== W.EchoWho.phone() || A.me.ageGroup === a || A.me.ageGroup === 'child') { LS(K.age, null); return; }
    if (signed() && !held()) putAge(a, true);
  }

  // ---------- 家长同意（13 岁以下）：第一版先藏起来，没有一条路走到这里 ----------
  function consentSheet(note) {
    const c = (A.me && A.me.consent) || {}, pending = c.state === 'pending';
    G.openModal('<div class="ac" id="ac-consent"><div class="big">👪</div><h2>' + h('ac.c.h') + '</h2>' +
      // 横着的小屏幕上这一页排成左右两栏，style.css 把每一段字都放进同一格，会叠在一起：几段字先包成一块，最下面那句自己占一行
      '<div style="grid-column:1;grid-row:2/span 4;display:flex;flex-direction:column;gap:10px">' +
      (c.state === 'revoked' ? '<p class="tip">' + h('ac.c.revoked') + '</p>' : '') +
      (pending && !A.consentRe
        ? '<p><b>' + h('ac.c.sent', { email: c.parentEmail || '' }) + '</b></p><p>' + h('ac.c.wait') + '</p></div>' +
          '<div class="ac-form"><button class="btn" data-act="ac_consent_check">' + h('ac.c.check') + '</button><button class="link" data-act="ac_consent_again">' + h('ac.c.again') + '</button></div>'
        : '<p>' + h('ac.c.p') + '</p></div><div class="ac-form"><input id="ac-parent" class="txt-in ac-in" type="email" inputmode="email" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="' + h('ac.c.ph') + '">' +
          '<button class="btn" data-act="ac_consent_send">' + h('ac.c.send') + '</button></div>') +
      '<p class="ac-msg" id="ac-msg">' + esc(note || '') + '</p><p class="ac-small" style="grid-row:6;align-self:center">' + h('ac.c.other') + '</p>' +
      '<div class="row"><button class="btn ghost" data-act="close">' + h('ac.in.later') + '</button></div></div>');
    if (pending && !A.consentRe) pollConsent();
  }
  async function consentSend() {
    const inp = $('#ac-parent'), email = String(inp ? inp.value : '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { const m = $('#ac-msg'); if (m) m.textContent = t('ac.in.bad.email'); return; }
    const r = await call('POST', '/consent/request', { parentEmail: email, ui: ui() });
    if (r.ok && r.json && r.json.consent) { A.consentRe = false; if (A.me) { A.me.consent = r.json.consent; setMe(A.me); } consentSheet(); return; }
    if (r.status === 409 && r.json && r.json.reason === 'granted') { await refresh(); proceed(); return; }
    const m = $('#ac-msg'); if (m) m.textContent = t(r.status === 400 ? 'ac.c.bad' : r.status === 429 ? 'ac.in.rate' : 'ac.in.net');
  }
  // 等家长同意：这一页开着就每隔一会儿问一次（GET /v1/consent），同意了自动接着走
  async function consentCheck(manual) {
    const r = await call('GET', '/consent');
    if (!r.ok || !r.json) { if (manual) { const m = $('#ac-msg'); if (m) m.textContent = t('ac.in.net'); } return false; }
    if (A.me) { A.me.consent = r.json.consent; A.me.features = r.json.features; LS(K.me, JSON.stringify(A.me)); }
    if (r.json.consent && r.json.consent.state === 'granted') {
      clearInterval(A.poll); A.poll = 0;
      await refresh();
      toast(t('ac.c.ok'));
      if ($('#ac-consent')) proceed();
      return true;
    }
    if (manual) { const m = $('#ac-msg'); if (m) m.textContent = t('ac.c.not'); }
    return false;
  }
  function pollConsent() {
    clearInterval(A.poll);
    A.poll = setInterval(() => { if (!$('#ac-consent') || !signed()) { clearInterval(A.poll); A.poll = 0; return; } consentCheck(false); }, CFG.poll);
  }

  // ---------- 今天的时间用完了 ----------
  // 13–17 岁和还没确认成年的：只有一句话，不提明天、不提买（不拖住他）。成年人：几点又有 +「⏱️ 加时」（这台设备买不了加时包时是「看看会员」）
  function quotaSheet() {
    const me = A.me || {}, q = me.quota || {}, premium = me.plan === 'monthly' || me.plan === 'yearly', pk = packsOn();
    if (!adultOk()) {
      G.openModal('<div class="ac" id="ac-quota"><div class="big">🌙</div><h2>' + h('shut.up') + '</h2>' +
        '<div class="row"><button class="btn" data-act="close" data-focus>' + h('ac.ok') + '</button></div></div>');
      return;
    }
    const more = pk ? '<button class="btn sun" data-act="ac_packs" data-focus>' + h('ac.pk.more') + '</button>' : premium ? '' : '<button class="btn sun" data-act="ac_member" data-focus>' + h('ac.q.member') + '</button>';
    G.openModal('<div class="ac" id="ac-quota"><div class="big">⏳</div><h2>' + h('ac.q.h') + '</h2><p>' + h(pk ? (premium ? 'ac.q.p.m' : 'ac.q.p') : 'ac.q.p.time', { time: timeOf(q.resetsAt) }) + '</p>' +
      '<div class="row"><button class="btn ghost" data-act="close">' + h('ac.ok') + '</button>' + more + '</div></div>');
  }
  // 聊天的评语页 / 空页上「今天的时间用完了」那一块（talk.js 的 outLine）。said：页面上已经写了「今天的聊天时间用完了」，没有按钮的那句就不重复
  function outBlock(said) {
    const pk = packsOn(), premium = A.me && (A.me.plan === 'monthly' || A.me.plan === 'yearly');
    if (!adultOk()) return said ? '' : '<p class="tk-out">' + h('shut.up') + '</p>';
    return '<p class="tk-out">' + h(pk ? 'ac.t.out' : 'ac.t.out.m') + '</p>' + (pk || !premium ? '<div class="tk-btns"><button class="btn sun small" data-act="' + (pk ? 'ac_packs' : 'ac_member') + '">' + h(pk ? 'ac.pk.more' : 'ac.btn.member') + '</button></div>' : '');
  }
  // 聊天被服务器挡住（402 quota）时状态行下面那个按钮上写什么（talk.js 的 cloudErr）
  const quotaFixLabel = () => t(!adultOk() ? 'ac.ok' : packsOn() ? 'ac.pk.more' : 'ac.btn.member');
  // 「⏱️ 加时」：打开会员页、滚到加时包那一块。不卖给他的（没确认成年），就是那一句话
  function packSheet() {
    if (kid()) return;
    if (!signed()) { A.pend = () => memberSheet('packs'); A.pendF = ''; signInSheet(); return; }
    if (!adultOk()) { quotaSheet(); return; }
    memberSheet('packs');
  }
  // 能不能买：聊天在这里开着才卖会员；加时包再加一条，只卖给成年人
  const mayBuy = () => !kid() && !shut('talk');
  const mayPack = () => mayBuy() && adultOk();
  // 付过钱的（现在是会员、宽限期里、有没用完的加时）：关着的地方、孩子的手机上也看得到他买的东西
  const hasPaid = () => paid(A.me) || /^(active|grace)$/.test(((A.me && A.me.subscription) || {}).state || '') || bankLeft() > 0;
  const memberDoor = () => mayBuy() || (signed() && hasPaid());

  // ---------- 会员 ----------
  const periodText = p => { if (!p || !p.unit) return ''; const u = /^(day|week|month|year)$/.test(p.unit) ? p.unit : 'month'; return (p.value || 1) > 1 ? t('ac.per.' + u + 's', { n: p.value }) : t('ac.per.' + u); };
  const durText = (p, count) => { if (!p || !p.unit) return ''; const u = /^(day|week|month|year)$/.test(p.unit) ? p.unit : 'month'; return t('ac.dur.' + u, { n: (p.value || 1) * (count || 1) }); };
  // 免费试用多久（StoreKit 的首次优惠；一周写成 7 天，和「免费试用 7 天」对得上）
  const trialText = o => (o && o.period && o.period.unit === 'week' ? t('ac.dur.day', { n: (o.period.value || 1) * (o.periodCount || 1) * 7 }) : durText(o && o.period, o && o.periodCount));
  function subLine(me) {
    const s = (me && me.subscription) || {};
    if (s.state === 'active' && s.expiresAt) return h('ac.m.until', { d: dateOf(s.expiresAt) });
    if (s.state === 'grace') return h('ac.m.grace', { d: dateOf(s.graceUntil) });
    if (s.state === 'expired') return h('ac.m.expired');
    if (s.state === 'revoked') return h('ac.m.revoked');
    return '';
  }
  function leftLine(me) {
    const q = me && me.quota; if (!q || !q.talk) return '';
    // iPhone 的口语题用本机识别（不算额度）：「口语打分今天还能用 n 次」就不写了，免得以为口语题也在扣次数
    const local = (() => { try { return !!(W.EchoTalk && EchoTalk.localSR && EchoTalk.localSR()); } catch (e) { return false; } })();
    // 加时包：服务器有这个字段就写（0 分钟也写，让人知道有这回事）；退款欠下的另写一行
    const bank = q.bank && (adultOk() || bankLeft() > 0) ? '<span class="ac-bank">' + h('ac.m.bank', { n: Math.floor(bankLeft() / 60) }) + '</span>' + (q.bank.owedSec > 0 ? '<br><small>' + h('ac.m.owed', { n: Math.ceil(q.bank.owedSec / 60) }) + '</small>' : '') : '';
    // 这里没开聊天：不写「今天还剩几分钟」（用不了），买过的加时包照写
    const s = [shut('talk') ? '' : h('ac.m.left', { n: Math.floor((talkLeft() || 0) / 60), time: timeOf(q.resetsAt) }), bank, q.asr && !local && !shut('asr') ? '<small>' + h('ac.m.asr', { n: q.asr.left }) + '</small>' : ''].filter(Boolean).join('<br>');
    return s ? '<p class="ac-left">' + s + '</p>' : '';
  }
  // 加时包那一块（会员页下面）：StoreKit 问得到、服务器也卖的那几包。分钟照服务器的，价格照 StoreKit 的
  function packsBlock() {
    if (!mayPack()) return '';
    const list = (A.packs || []).filter(p => p.min > 0).sort((a, b) => a.min - b.min);
    if (!list.length) return '';
    return '<div class="ac-packs-h" id="ac-packs"><h3>' + h('ac.pk.h') + '</h3><small>' + h('ac.pk.p') + '</small></div>' +
      list.map(p => '<div class="ac-prod ac-pack" data-kind="pack" data-id="' + esc(p.id) + '"><div><b>' + h('ac.pk.name', { n: p.min }) + '</b>' +
        '<span class="ac-price">' + esc(p.displayPrice) + '</span><small>' + h('ac.pk.line', { n: p.min }) + '</small></div>' +
        '<button class="btn sun" data-act="ac_pack" data-id="' + esc(p.id) + '"' + (A.buying || !A.canPay ? ' disabled' : '') + '>' + h(A.buying === p.id ? 'ac.wait' : 'ac.pk.buy') + '</button></div>').join('') +
      '<p class="ac-small ac-keep">' + h('ac.pk.keep') + '</p>';
  }
  // focus：'packs' = 打开就滚到加时包那一块（时间用完了点「加时」来的）；'' = 从头看；不给 = 重画，照上一次的
  function memberSheet(focus) {
    if (typeof focus === 'string') { A.mfocus = focus === 'packs' ? 'packs' : ''; A.mscroll = A.mfocus === 'packs'; }
    if (kid() && !signed()) return;
    if (typeof focus === 'string' && signed() && canIap() && !kid() && !A.buying) {
      loadProducts().then(done => { if (done && $('#ac-member') && !A.buying) memberSheet(); });
    }
    const me = A.me, buyable = mayBuy(), why = buyable ? '' : shut('talk');
    let body = '', foot = '';
    if (!signed()) body = '<p>' + h(buyable ? 'ac.m.signin' : 'shut.signin') + '</p><button class="btn wide" data-act="ac_signin">' + h('ac.btn.signin') + '</button>';
    else {
      const premium = me && (me.plan === 'monthly' || me.plan === 'yearly'), sl = subLine(me);
      body = '<div class="ac-plan"><b>' + esc(planName(me)) + '</b>' + (sl ? '<small>' + sl + '</small>' : '') + '</div>' + leftLine(me);
      if (!buyable) {
        // 这里没开聊天、孩子的手机：不卖。付过钱的人要的都还在：到期日、分钟数、管理、恢复；加时包留着
        body += '<p class="tip" id="ac-m-shut">' + (why === 'ask' ? esc(shutText('ask')) : hasPaid() ? h('shut.payer') : esc(shutText(why))) + '</p>' +
          (why === 'ask' ? '<button class="btn small ghost" data-act="ac_again">' + h('shut.again') + '</button>' : '') +
          (premium && canIap() ? '<div class="ac-row"><button class="btn small ghost" data-act="ac_manage">' + h('ac.m.manage') + '</button></div>' : '');
        if (canIap()) foot = '<button class="btn ghost" data-act="ac_restore">' + h('ac.m.restore') + '</button>';
      } else if (canIap()) {
        if (!A.prods && !A.prodErr) body += '<p class="ac-small" id="ac-prods">' + h('ac.m.loading') + '</p>';
        else if (!A.prods || !A.prods.length) body += '<p class="ac-small">' + h('ac.m.noprod') + '</p><button class="btn small ghost" data-act="ac_prices">' + h('shut.again') + '</button>';
        else {
          body += A.prods.map(p => {
            const cur = premium && me.plan === p.kind && me.subscription && me.subscription.productId === p.id;
            // 这个 Apple 账户还能免费试用（StoreKit 说的，天数、价格都不写死）：按钮写「免费试用 7 天」，下面一行写试用完多少钱
            const trial = !cur && p.trial && p.introOffer && p.introOffer.paymentMode === 'freeTrial';
            // 每一档写清楚买到什么：每天聊几分钟（服务器的 PLANS；老服务器没给就写 StoreKit 的商品说明）
            const daily = p.min > 0 ? '<small class="ac-daily">' + h('ac.m.daily', { n: p.min }) + '</small>' : p.description ? '<small>' + esc(p.description) + '</small>' : '';
            return '<div class="ac-prod" data-kind="' + esc(p.kind) + '"><div><b>' + esc(p.title || t('ac.plan.' + (p.kind === 'yearly' ? 'yearly' : 'monthly'))) + '</b>' +
              '<span class="ac-price">' + esc(p.displayPrice) + ' ' + esc(periodText(p.period)) + '</span>' + daily +
              (trial ? '<small class="ac-trial">' + h('ac.m.trial.then', { price: p.displayPrice, per: periodText(p.period) }) + '</small>' : '') + '</div>' +
              (cur ? '<span class="ac-cur">' + h('ac.m.cur') + '</span>' : '<button class="btn sun" data-act="ac_buy" data-k="' + esc(p.kind) + '"' + (A.buying || !A.canPay ? ' disabled' : '') + '>' +
                (A.buying === p.id ? h('ac.wait') : trial ? h('ac.m.trial.btn', { d: trialText(p.introOffer) }) : h('ac.m.buy')) + '</button>') + '</div>';
          }).join('');
          if (!A.canPay) body += '<p class="ac-small">' + h('ac.m.nopay') + '</p>';
        }
        // 「恢复购买」放在最下面那一排、和「关闭」并排（那一排是贴底的）：小屏上不用往下滑就看得到（2026-12-08，上架前；审核一定会点它）
        body += (premium ? '<div class="ac-row"><button class="btn small ghost" data-act="ac_manage">' + h('ac.m.manage') + '</button></div>' : '') +
          '<p class="ac-small ac-auto">' + h('ac.m.legal') + '</p>' + packsBlock();
        foot = '<button class="btn ghost" data-act="ac_restore">' + h('ac.m.restore') + '</button>';
      } else body += '<p class="tip">' + h('ac.m.soon') + '</p>';
    }
    G.openModal('<div class="ac" id="ac-member"><h2>' + h('ac.m.h') + '</h2>' + body +
      legalLinks('') + '<div class="row">' + foot + '<button class="btn ghost" data-act="close">' + h('ac.close') + '</button></div></div>');
    // 从「加时」来的：滚到加时包那一块（价格还没读到时等读到了再滚，只滚一次：买的时候重画不跳）
    const pk = A.mscroll && $('#ac-packs');
    if (pk) { A.mscroll = false; pk.classList.add('ac-focus'); try { pk.scrollIntoView({ block: 'start' }); } catch (e) { /* 老浏览器 */ } }
  }
  // 每次打开、付款前都重查。后开的页面不接收上一次问到的价格和试用资格。
  let productSeq = 0;
  async function loadProducts() {
    const stamp = sessionStamp(), seq = ++productSeq, current = () => seq === productSeq && sameSession(stamp);
    A.prods = A.packs = null; A.prodErr = '';
    const open = await askPub(true);
    if (!current()) return;
    if (!open || !mayBuy()) { A.prodErr = 'region'; return true; }
    if (refreshing) await refreshing;
    if (!current()) return;
    const who = whoQ(), [me, r] = await Promise.all([refresh(), native('iapProducts', [''], 20000)]);
    if (!current()) return;
    const d = parse(r.data);
    if (me && who === whoQ() && mayBuy() && !me.updateRequired && !(me.features && me.features.talk === false) && r.type === 'ok' && Array.isArray(d.products)) {
      A.prods = d.products.filter(p => p && p.id && (p.kind === 'monthly' || p.kind === 'yearly')).map(p => Object.assign({}, p, { min: me.plans && me.plans[p.kind] && me.plans[p.kind].talkMin }));
      A.packs = d.products.filter(p => p && p.id && (p.kind === 'pack' || p.type === 'Consumable')).map(p => Object.assign({}, p, { min: packMin(p.id) }));
      A.canPay = d.canPay !== false;
    } else A.prodErr = (d && d.error) || 'store';
    return true;
  }
  const offer = p => p && JSON.stringify([p.id, p.kind, p.type, p.displayPrice, p.price, p.currency, p.groupId, periodText(p.period), p.trial, p.introEligible, p.introOffer && p.introOffer.paymentMode, trialText(p.introOffer), p.min]);
  // 一笔交易交给服务器（POST /v1/iap/apple）：存好了（200）才算数
  async function submit(tx, hand) {
    if (!tx || !tx.jws) return { ok: false };
    const stamp = sessionStamp();
    const post = () => call('POST', '/iap/apple', Object.assign({ signedTransaction: tx.jws }, whoBody()), { pub: hand === true });
    let r = await post(); if (!sameSession(stamp)) return { ok: false };
    // 测试版（TestFlight）买的：服务器要先见过苹果签的 App 收据。登录时没拿到的，这里补交一次再试
    if (!r.ok && r.json && r.json.reason === 'environment' && A.me && A.me.appReceipt === false) {
      await lateTx(); if (!sameSession(stamp)) return { ok: false };
      if (A.me && A.me.appReceipt) r = await post();
      if (!sameSession(stamp)) return { ok: false };
    }
    if (r.ok && r.json && r.json.me) setMe(r.json.me);
    if (r.json && r.json.assigned && tx.transactionId) LS(K.assigned, String(tx.transactionId));
    return { ok: r.ok, status: r.status, reason: r.json && r.json.reason, assigned: r.json && r.json.assigned, sub: r.json && r.json.subscription, pack: r.json && r.json.pack };
  }
  // 交给服务器、**服务器说存好了才 finish**（没 finish 的苹果下次打开 App 还会再给，iapPending 能拿到）。
  // 服务器确认已记给购买人，也要结束交易，免得下次再交。
  async function settle(tx) {
    const stamp = sessionStamp(), s = await submit(tx);
    if (!sameSession(stamp)) return { ok: false };
    const kept = s.ok || (s.status === 409 && s.reason === 'iap_owned' && (s.assigned || isPack(tx)));
    if (kept && tx.transactionId) await native('iapFinish', [String(tx.transactionId)], 20000);
    return s;
  }
  // 退款 / 撤销（kind = revoked）：交给服务器，存好了再 iapFinish——原生这时才记下「这次退款交过了」，没交成的（没网、服务器忙）下次回到前台再发来。
  // 同一次退款会从几条路来（苹果当场通知、原生补查、iapPending）：正在交的、交过的不再交一遍，也不再提示一遍。
  // 说不说一句（服务器都要知道，话不一定要说）：
  //   孩子模式不说（钱的事不对孩子说，家长在会员页看得到）；不是这个账号买的不说；还有别的会员在用的不说（「现在是免费版」是错的）；
  //   很久以前退的（换了新手机、重装以后又查到）不说，除非会员就是这一下没了的
  const RF = {}, RF_NEW = 7 * 864e5;   // RF：'登录序号:交易编号:退款时间' → 1 正在交 / 2 交过了
  const paid = me => !!me && (me.plan === 'monthly' || me.plan === 'yearly');
  async function refunded(tx) {
    if (held()) return;   // 新教学里还没同意：先不交，同意以后 iapPending 会再叫原生查一遍
    const stamp = sessionStamp(), key = stamp.seq + ':' + tx.transactionId + ':' + tx.revoked;
    if (RF[key] === 1) return;
    if (RF[key] === 2) { await native('iapFinish', [String(tx.transactionId)], 20000); return; }   // 交过了、原生没记上：再告诉它一次
    RF[key] = 1;
    try {
      const me = A.me || await refresh(); if (!me || !sameSession(stamp)) return;
      const pack = isPack(tx), mine = !tx.appAccountToken || String(tx.appAccountToken).toLowerCase() === String(me.iapToken || '').toLowerCase();
      const was = paid(me), s = await settle(tx);
      if (!sameSession(stamp) || (!s.ok && !s.assigned)) return;
      RF[key] = 2;
      if (pack && s.pack && s.pack.state !== 'revoked') return;   // 这次退款早就撤销了，分钟还在：不说「退款了」
      const fresh = Date.now() - (+tx.revoked || 0) < RF_NEW, now = paid(A.me);
      if (!kid() && mine && (pack ? fresh : !now && (fresh || was))) toast(t(pack ? 'ac.pk.refund' : 'ac.iap.revoked'));
      if ($('#ac-member')) memberSheet();
    } finally { if (RF[key] === 1) delete RF[key]; }
  }
  // 打开 App / 登录以后：先补没 finish 的（iapPending），再把现在有效的交给服务器核对（iapCurrent）。
  // iPhone 的原生收到 iapPending 还会顺手补查一遍退款（Store.swift 的 sweep），查到的从 echo-iap 事件来
  async function reconcile() {
    if (!signed() || !canIap() || A.reconciling) return;
    const stamp = sessionStamp();
    A.reconciling = true;
    try {
      const p = await native('iapPending', [], 20000);
      if (p.type === 'ok') for (const tx of parse(p.data).transactions || []) {
        if (!sameSession(stamp)) return;
        const s = await (tx.kind === 'revoked' ? refunded(tx) : settle(tx));
        if (sameSession(stamp) && s && s.assigned) toast(t('ac.buy.assigned'));
      }
      if (!sameSession(stamp)) return;
      const c = await native('iapCurrent', [], 20000);
      if (c.type === 'ok') for (const tx of parse(c.data).entitlements || []) {
        if (!sameSession(stamp)) return;
        if (LS(K.assigned) !== String(tx.transactionId)) await submit(tx);
      }
      if (!sameSession(stamp)) return;
      await refresh();
    } finally { if (sameSession(stamp)) A.reconciling = false; }
  }
  function buy(kind) {
    if (!mayBuy()) return;
    if (!signed()) { A.pend = () => memberSheet(''); A.pendF = ''; signInSheet(); return; }
    const p = (A.prods || []).find(x => x.kind === kind); if (!p || A.buying) return;
    doBuy(p);
  }
  function buyPack(id) {
    if (!mayPack()) { toast(t('ac.buy.changed')); return; }
    if (!signed()) { A.pend = () => memberSheet('packs'); A.pendF = ''; signInSheet(); return; }
    if (A.buying) return;
    const p = (A.packs || []).find(x => x.id === id); if (!p || !packMin(id)) { toast(t('ac.buy.changed')); return; }
    doBuy(p);
  }
  async function doBuy(p) {
    const pack = !!packMin(p.id);
    if (A.buying || !(pack ? mayPack() : mayBuy())) return;   // 点的时候再看一次：孩子、关着的地方、没确认成年的加时包，都到不了苹果的付款框
    const stamp = sessionStamp(), before = A.me, who = whoQ();
    let purchased = false;
    A.buying = p.id; memberSheet();
    try {
      await loadProducts();
      if (!sameSession(stamp)) return;
      const me = A.me, tok = me && me.iapToken, current = ((pack ? A.packs : A.prods) || []).find(x => x.id === p.id);
      if (!signed() || whoQ() !== who || !A.canPay || !canIap() || !before || !me || before.ageGroup !== me.ageGroup ||
          offer(current) !== offer(p) || !(pack ? mayPack() && p.min === packMin(p.id) : mayBuy() && !(paid(me) && me.subscription && me.subscription.productId === p.id))) {
        toast(t('ac.buy.changed')); return;
      }
      if (!tok) { toast(t('ac.in.net')); return; }
      const r = await native('iapBuy', [p.id, tok], 0);   // 苹果的确认框：不限时
      if (!sameSession(stamp)) return;
      const d = parse(r.data);
      if (r.type !== 'ok') { toast(t(d.error === 'payments-disabled' ? 'ac.buy.e.disabled' : d.error === 'busy' ? 'ac.buy.e.busy' : d.error === 'network' ? 'ac.buy.e.network' : 'ac.buy.e.other')); return; }
      if (d.status === 'cancelled') return;
      if (d.status === 'pending') { toast(t('ac.buy.pending')); return; }
      if (d.status === 'purchased' || d.status === 'unverified') {
        purchased = true;
        const s = await settle(d);
        if (!sameSession(stamp)) return;
        if (pack && s.ok) packToast(s.pack);
        else if (pack) toast(t(s.reason === 'iap_owned' ? 'ac.pk.owned' : 'ac.buy.later'));
        else if (s.assigned) toast(t('ac.buy.assigned'));
        else toast(t(s.ok ? 'ac.buy.ok' : s.reason === 'iap_owned' ? 'ac.buy.owned' : 'ac.buy.later'));
        if (s.ok && G && G.confetti && (!pack || (s.pack && s.pack.state === 'credited' && s.pack.added !== false))) G.confetti(60);
      }
    } finally { A.buying = false; if (sameSession(stamp) && ($('#ac-member') || $('#modal').hidden)) memberSheet(purchased ? '' : undefined); }
  }
  function packToast(pack) {
    if (pack && pack.state === 'revoked') { toast(t('ac.pk.refund')); return; }
    if (!pack || pack.state !== 'credited' || pack.added === false) return;
    const left = Math.floor(bankLeft() / 60);
    toast(left < pack.min ? t('ac.pk.available', { n: left }) : t('ac.pk.ok', { n: pack.min }));
  }
  async function restore() {
    if (!signed()) { signInSheet(); return; }
    const stamp = sessionStamp(), r = await native('iapRestore', [], 0), data = parse(r.data);
    if (!sameSession(stamp)) return;
    const code = data.syncCode || data.error || data.syncError;
    if (data.cancelled || code === 'cancelled') { toast(t('ac.rs.cancel')); return; }
    if (r.type !== 'ok' || data.synced !== true || !Array.isArray(data.entitlements)) {
      toast(t(code === 'network' || navigator.onLine === false ? 'ac.rs.network' : 'ac.rs.retry')); return;
    }
    let n = 0, error = '';
    for (const tx of data.entitlements) {
      const s = await submit(tx, true);
      if (!sameSession(stamp)) return;
      if (s.ok && paid(A.me)) n++;
      else if (!s.ok) error = s.reason === 'iap_owned' ? 'ac.rs.owner' : !s.status ? 'ac.rs.network' : s.status === 429 || s.status >= 500 ? 'ac.rs.busy' : 'ac.rs.retry';
    }
    await refresh(true);
    if (!sameSession(stamp)) return;
    toast(t(n ? 'ac.rs.ok' : error || 'ac.rs.none'));
    if ($('#ac-member')) memberSheet('');
  }
  async function manage() {
    const stamp = sessionStamp();
    await native('iapManage', [], 0); if (!sameSession(stamp)) return;
    const c = await native('iapCurrent', [], 20000);
    if (c.type === 'ok') for (const tx of parse(c.data).entitlements || []) { if (!sameSession(stamp)) return; await submit(tx, true); }
    if (!sameSession(stamp)) return;
    await refresh(true);
    if (sameSession(stamp) && $('#ac-member')) memberSheet('');
  }
  // 原生听到的交易（续费、退款 / 撤销、到期、换方案、「询问购买」批准了、别的设备上买的）：交给服务器，存好了再 finish
  W.addEventListener('echo-iap', async e => {
    const tx = e && e.detail; if (!tx || !CLOUD.on || !signed()) return;   // 没登录：下次登录时 iapPending 会再给
    if (tx.kind === 'revoked') { await refunded(tx); return; }
    const stamp = sessionStamp(), s = await settle(tx);
    if (!sameSession(stamp)) return;
    if (s.assigned) toast(t('ac.buy.assigned'));
    if (!s.ok) return;
    if (s.pack || isPack(tx)) { packToast(s.pack); if ($('#ac-member')) memberSheet(); return; }   // 加时包：「询问购买」批准了
    const k = /^(purchase|renewal|expired|upgraded)$/.test(tx.kind) ? tx.kind : 'purchase';
    toast(t('ac.iap.' + k));
    if ($('#ac-member')) memberSheet('');
  });

  // ---------- 账号页（设置里）、删号 ----------
  // 手机和账号对不上：一句话，点开就是那一页
  function mixLine() {
    const k = { low: 'au.mix.low.h', kid: 'au.mix.kid.h', left: 'au.phone.low' }[mixed()];
    return k ? '<button class="tip" id="ac-mix" data-act="ac_mix" style="background:none;border:0;font:inherit;text-align:center;text-decoration:underline;color:inherit">' + h(k) + ' ›</button>' : '';
  }
  // 13 岁以下没登录的：没有这一页。登录着的（以前留下的、家长的账号）：看得到自己的东西、能退出、管理、恢复、删除，没有登录和买的门
  function accountSheet(noRefresh) {
    if (kid() && !signed()) return;
    const me = A.me, off = shut('talk');
    let body;
    if (!signed()) body = '<p>' + h(off ? 'shut.signin' : 'ac.a.none') + '</p><button class="btn wide" data-act="ac_signin">' + h('ac.btn.signin') + '</button>';
    else {
      const who = me && me.email ? h('ac.a.email', { e: me.email }) : me && me.apple ? h('ac.a.apple') : '';
      const age = me && me.ageGroup ? t('ac.age.' + me.ageGroup) : t('ac.a.age.none');
      const cs = me && me.consent && me.consent.required ? '<li>' + h('ac.a.consent', { s: t('ac.cs.' + (me.consent.state || 'none')) }) + '</li>' : '';
      body = '<ul class="ac-info">' + (who ? '<li>' + who + '</li>' : '') + '<li>' + h('ac.a.age', { a: age }) + (me && !me.ageGroup && !kid() ? ' <button class="link" data-act="ac_agepick">' + h('ac.s.age') + '</button>' : '') + '</li>' + cs +
        '<li><b>' + esc(planName(me)) + '</b> ' + subLine(me) + '</li></ul>' + leftLine(me) + (off && off !== 'ask' ? '<p class="tip">' + (hasPaid() ? h('shut.payer') : esc(shutText(off))) + '</p>' : '') +
        (canConfirm() ? '<button class="btn small" data-act="ac_confirm">' + h('shut.apple') + '</button>' : '') +
        '<div class="ac-row">' + (memberDoor() ? '<button class="btn sun" data-act="ac_member">' + h('ac.btn.member') + '</button>' : '') + '<button class="btn ghost" data-act="ac_signout">' + h('ac.a.signout') + '</button></div>' +
        '<button class="link ac-del" data-act="ac_delete">' + h('ac.a.delete') + '</button>';
    }
    G.openModal('<div class="ac" id="ac-account"><h2>' + h('ac.a.h') + '</h2>' + mixLine() + body + legalLinks('', !kid()) + '<div class="row"><button class="btn ghost" data-act="close">' + h('ac.close') + '</button></div></div>');
    if (signed() && !noRefresh) { const before = JSON.stringify(A.me); refresh().then(() => { if ($('#ac-account') && A.me && JSON.stringify(A.me) !== before) accountSheet(true); }); }   // 账号信息变了才重画（不然按钮会在手指下面换掉）
  }
  let deleting = null;
  function deleteSheet(step) {
    if (step === 1) deleting = sessionStamp();
    if (!deleting || !sameSession(deleting)) return;
    if (step === 2) {
      G.openModal('<div class="ac" id="ac-delete2"><div class="big">⚠️</div><h2>' + h('ac.d.h2') + '</h2><p>' + h('ac.d.p2') + '</p>' +
        '<div class="row"><button class="btn ghost" data-act="close" data-focus>' + h('ac.cancel') + '</button><button class="btn coral" data-act="ac_delete_go">' + h('ac.d.final') + '</button></div></div>');
      return;
    }
    G.openModal('<div class="ac" id="ac-delete"><div class="big">🗑️</div><h2>' + h('ac.d.h') + '</h2><ul class="ac-info">' + h('ac.d.p') + (window.TeachMinute ? TeachMinute.accNote() : '') + '</ul>' +
      '<div class="row"><button class="btn ghost" data-act="close" data-focus>' + h('ac.cancel') + '</button><button class="btn" data-act="ac_delete_next">' + h('ac.d.go') + '</button></div></div>');
  }
  async function deleteGo() {
    if (!deleting || !sameSession(deleting) || deleting.busy) return;
    const stamp = deleting; stamp.busy = true;
    const r = await call('DELETE', '/me', {}, { pub: true });   // 账号写成 13 岁以下的大人要删掉重来：这时候按孩子算、家长没同意过，也要删得掉
    stamp.busy = false;
    if (r.stale || deleting !== stamp) return;
    if (r.status === 401) {
      toast(t('ac.d.again'));
      if (!signed() && !kid() && $('#ac-delete2')) {
        signInSheet(stamp.id);
      }
      return;
    }
    if (!sameSession(stamp)) return;
    if (!r.ok || !r.json || r.json.deleted !== true) { toast(t('ac.d.fail')); return; }
    clearLocal(); A.again = false;
    if (window.TeachMinute) TeachMinute.wipeAll().catch(() => {});   // 这台手机里存的录音（第一天那句、「一分钟说说你自己」）一起删
    G.openModal('<div class="ac" id="ac-deleted"><div class="big">✅</div><h2>' + h('ac.d.h') + '</h2><p>' + h('ac.d.done') + '</p><p class="tip">' + h('ac.d.sub') + '</p>' +
      '<div class="row"><button class="btn" data-act="close" data-focus>' + h('ac.ok') + '</button></div></div>');
  }

  // ---------- 举报（聊天里 AI 的话、评语）----------
  const REASONS = ['rude', 'scary', 'wrong', 'personal', 'other'];
  function reportSheet(o) {
    if (!o || !o.turns || !o.turns.length) return;
    A.rep = { o, reason: A.rep && A.rep.o === o ? A.rep.reason : '' };
    const R = A.rep;
    G.openModal('<div class="ac" id="ac-report"><h2>' + h('ac.r.h') + '</h2><p class="ac-small">' + h('ac.r.p') + '</p>' +
      '<blockquote class="ac-quote">' + esc(o.turns[o.turns.length - 1].text) + '</blockquote>' +
      '<div class="ac-reasons">' + REASONS.map(r => '<button class="btn small ' + (R.reason === r ? 'on' : 'ghost') + '" data-act="ac_rep_reason" data-v="' + r + '">' + h('ac.r.' + r) + '</button>').join('') + '</div>' +
      '<textarea id="ac-note" class="txt-in ac-in" maxlength="300" rows="2" placeholder="' + h('ac.r.note.ph') + '"></textarea>' +
      '<div class="row"><button class="btn ghost" data-act="close">' + h('ac.cancel') + '</button><button class="btn" data-act="ac_rep_send"' + (R.reason ? '' : ' disabled') + '>' + h('ac.r.send') + '</button></div></div>');
  }
  async function reportSend() {
    const R = A.rep; if (!R || !R.reason) return;
    const note = (($('#ac-note') || {}).value || '').trim().slice(0, 300);
    const o = R.o, body = Object.assign({ npc: o.npc || null, quest: o.quest || null, reason: R.reason, turns: o.turns.slice(-8).map(x => ({ who: x.who === 'you' ? 'you' : 'npc', text: String(x.text || '').slice(0, 500) })) }, whoBody());
    if (note) body.note = note;
    const r = await call('POST', '/report', body);
    if (r.stale || R !== A.rep) return;
    G.closeModal();
    toast(t(r.ok ? 'ac.r.ok' : 'ac.r.fail'));
    A.rep = null;
  }

  // ---------- 别的地方用的几块 ----------
  // 首页「和岛民聊天」那一栏最上面：这里没开 → 一句话；还没登录 → 登录送 n 分钟；登录了 → 今天还剩几分钟 + 会员。孩子没有这一条
  function strip() {
    if (!CLOUD.on || (kid() && mixed() !== 'who')) return '';
    const off = mixed() === 'who' ? '' : shut('talk');
    if (off) return '<div class="ac-strip" data-shut="' + off + '"><span>' + esc(shutText(off)) + '</span>' + (canConfirm() ? '<button class="btn small" data-act="ac_confirm">' + h('shut.apple') + '</button>' : off === 'ask' || off === 'state' ? '<button class="btn small" data-act="ac_again">' + h('shut.again') + '</button>' : '') +
      (signed() ? '<button class="btn small ghost" data-act="ac_account" aria-label="' + h('ac.s.account') + '">👤</button>' : '') + '</div>';
    if (!signed() && mixed() !== 'who') return '<div class="ac-strip"><span>' + h('ac.s.signin', { n: freeMin() }) + '</span><button class="btn small" data-act="ac_signin">' + h('ac.btn.signin') + '</button></div>';
    if (!A.me || Date.now() - A.at > 60000) refresh();
    const w = need('talk');
    const line = w === 'mix' ? '<span>' + h('te.who.q') + '</span><button class="btn small" data-act="ac_mix">' + h('ac.age.btn') + '</button>'
      : w === 'age' ? '<span>' + h('ac.s.age') + '</span><button class="btn small" data-act="ac_agepick">' + h('ac.age.btn') + '</button>'
      : w === 'shut' ? '<span>' + h('shut.age') + '</span>'
      : '<span>' + h('ac.s.left', { n: Math.floor((talkLeft() || 0) / 60) }) + (adultOk() && bankLeft() >= 60 ? ' · ' + h('ac.s.bank', { n: Math.floor(bankLeft() / 60) }) : '') + ' · <small>' + esc(planName(A.me)) + '</small></span><button class="btn small sun" data-act="ac_member">' + h('ac.btn.member') + '</button>';
    return '<div class="ac-strip">' + line + (signed() ? '<button class="btn small ghost" data-act="ac_account" aria-label="' + h('ac.s.account') + '">👤</button>' : '') + '</div>';
  }
  // 设置页最上面一行。孩子没登录的没有这一行
  function settingsRow() {
    if (!CLOUD.on || (kid() && !signed())) return '';
    return '<div class="set" id="set-account"><label>' + h('ac.set.row') + '</label><div class="say-row"><span class="set-v">' + (signed() ? h('ac.set.in', { plan: planName(A.me) }) : h('ac.set.out')) + '</span>' +
      '<button class="btn small ghost" data-act="ac_account">' + h('ac.set.btn') + '</button></div></div>';
  }
  // 学习锁（game.js 的 gate）：'' 照常；shut 这里没开聊天（孩子都是）→ 聊天这一项不用做；quota 今天聊天时间用完了（照 chatDaily 办）
  function gateWhy() {
    if (!CLOUD.on) return '';
    const w = need('talk');
    return w === 'quota' ? 'quota' : w ? 'shut' : '';
  }
  // 口语题没听到时那一行、首页红条：云端模式自己的说法（没有就返回 ''，game.js 照原来的）
  function failText(f, why) {
    if (!CLOUD.on) return '';
    if (why === 'closed' || why === 'shut' || ((f === 'nokey' || why === 'signin') && shut('asr'))) return t('g.fail.lang');   // 孩子、这里没开：只有手机自带的识别能打分，不提登录
    if (f === 'nokey' || why === 'signin') return t('ac.fail.signin');
    if (why === 'quota') return t('ac.fail.quota');
    if (why === 'consent') return t('ac.err.consent');
    return '';
  }
  function barText(st) {
    if (!CLOUD.on || !st) return '';
    if (st.cls === 'nokey' || st.why === 'signin') return t('ac.bar.signin');
    if (st.why === 'quota') return t('ac.bar.quota');
    return '';
  }
  // 点首页红条：云端模式下直接给能解决问题的那一页；返回 true = 处理了
  function barInfo(st) {
    if (!CLOUD.on || !st) return false;
    if (kid()) return true;
    if (st.cls === 'nokey' || st.why === 'signin') { A.pend = null; A.pendF = ''; signInSheet(); return true; }
    if (st.why === 'quota') { refresh(); quotaSheet(); return true; }
    return false;
  }
  // 聊天连不上时状态行下面那个按钮要做的事（talk.js 的 talk_fix）：code = signin / quota / 别的
  function fix(code, then) {
    if (kid()) return;
    A.pend = then || null; A.pendF = 'talk';
    if (shut('talk')) { shutSheet('talk'); return; }
    if (code === 'signin' || !signed()) { signInSheet(); return; }
    if (code === 'quota') { refresh(); quotaSheet(); return; }
    refresh().then(() => { const w = need('talk'); if (w) sheetFor(w); });
  }
  // 首次设置向导：云端模式代替「粘贴 AI 密钥」的那一页（setup.js）。只有自己学的人有这一页：孩子没有登录的门
  function setupPage() {
    const me = A.me;
    return '<div class="su-hero">🤖</div><h2>' + h('ac.su.title') + '</h2>' +
      '<div class="su-card ai"><p>' + h(window.EchoPacks && EchoPacks.on ? 'ac.su.p1.c' : 'ac.su.p1') + '</p><p>' + (shut('talk') ? h('shut.signin') : h('ac.su.p2', { n: freeMin() })) + '</p></div>' +
      (signed() ? '<p class="su-done-line">' + h('ac.su.done', { who: (me && (me.email || (me.apple ? t('ac.a.apple') : ''))) || '' }) + '</p>'
        : '<button class="btn sun" data-act="ac_signin" id="su-ac-signin">' + h('ac.su.signin') + '</button>') +
      '<p class="su-small">' + h('ac.su.p3') + '</p>';
  }
  const setupSum = () => h('ac.su.sum', { v: t(signed() ? 'ac.su.sum.in' : 'ac.su.sum.out') });

  // 按回车：邮箱 → 发验证码，验证码 → 登录，家长邮箱 → 发给家长
  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !e.target || !e.target.id) return;
    const id = e.target.id;
    if (id === 'ac-email') { e.preventDefault(); sendCode(); } else if (id === 'ac-code') { e.preventDefault(); verify(); } else if (id === 'ac-parent') { e.preventDefault(); consentSend(); }
  });
  // 验证码填满 6 位自动登录
  document.addEventListener('input', e => { if (e.target && e.target.id === 'ac-code' && String(e.target.value).replace(/\D/g, '').length === 6 && !A.form.busy) verify(); });

  // 打开 App：有令牌就更新账号信息、补交没 finish 的交易；通过 Apple 登录的看一眼授权是不是被停用了
  async function boot() {
    if (!CLOUD.on || !signed() || held() || kid() || A.booted) return;   // 还没同意：等同意以后 wake()；一次打开只做一次（加载时的定时器和 wake 谁先到算谁的）
    A.booted = true;
    const seq = loginSeq;
    await askPub();   // 先知道这里开了什么、App Store 是哪国的，问账号信息时要带上
    if (seq !== loginSeq) return;
    await refresh(); if (seq !== loginSeq) return;
    follow(); await lateTx(); if (seq !== loginSeq) return;
    const au = LS(K.apple);
    if (au && nat('appleCredentialState')) {
      const r = await native('appleCredentialState', [au], 10000);
      if (seq !== loginSeq) return;
      if (r.type === 'ok' && /^(revoked|notFound)$/.test(parse(r.data).state || '')) { clearLocal(); return; }
    }
    reconcile();
  }
  // 更新以前就登录着的：把苹果签的那一份补交一次（新登录的在登录时就交了）
  async function lateTx() {
    if (!signed() || !A.me || !A.me.id || held() || kid() || (LS(K.tx) === A.me.id && A.me.appReceipt !== false)) return;
    LS(K.tx, null);   // 旧版可能误标已交，以这次登录验过的为准。
    const seq = loginSeq, id = A.me.id, x = await appTx(); if (!x.appTx || seq !== loginSeq) return;
    const r = await call('PATCH', '/me', Object.assign(x, whoBody())); if (r.ok && r.json && r.json.appReceipt !== false) { LS(K.tx, id); setMe(r.json); }
  }
  W.addEventListener('online', () => { if (CLOUD.on && signed()) refresh().then(follow); });
  // 新教学里刚同意：把同意以前压着的补上（账号信息、没做完的购买；这里开了什么没问到的再问一次）
  function wake() { if (!CLOUD.on || held()) return; askPub(); if (A.booted) follow(); else boot(); }

  function init(api) {
    G = api;
    if (W.EchoWhoUI) W.EchoWhoUI.init(api);
    if (CLOUD.on && W.EchoWho) { whoWas = pubWho() ? W.EchoWho.phone() : null; const f = W.EchoWho.set; W.EchoWho.on('change', turn); W.EchoWho.set = (to, o) => { const ok = f(to, o); if (ok) turn(); return ok; }; }   // 账号写着 13–17、手机从 13–17 改成 18 岁以上：按谁算没变，who.js 不发 change，所以改人的那一下也看
    if (!CLOUD.on) return {};
    if (W.EchoWho) W.EchoWho.on('change', () => setTimeout(() => { opened(); ageAtOpen(); }, 0));
    setTimeout(boot, 300); setTimeout(askPub, 60);
    setTimeout(() => { if (LS(K.stop)) retryStops(); }, 900);   // 上次没发出去的停号
    W.addEventListener('online', () => { askPub(Date.now() - O.at > 60e3); if (LS(K.stop)) retryStops(); });   // 换了网，人可能也换了地方：再问一次
    // 切回前台：没问到的、过了一个钟头的（人可能换了地方）再问一次，算又打开一次
    document.addEventListener('visibilitychange', () => { if (!document.hidden && (!O.here || Date.now() - O.at > 3600e3)) askPub(true); });
    return {
      ac_signin: () => { A.pend = null; A.pendF = ''; signInSheet(); },
      ac_again: el => {
        el.disabled = true; el.textContent = t('ac.wait');
        askPub(true).then(() => { if ($('#ac-shut')) shutAgain(); else if ($('#ac-member')) memberSheet(''); if (el.isConnected) { el.disabled = false; el.textContent = t('shut.again'); toast(shutText(shut('talk'))); } });
      },
      ac_confirm: () => { const from = $('#ac-account') ? accountSheet : $('#ac-shut') ? shutAgain : null; confirmAge(() => { if (from && !$('#modal').hidden) from(); }); },
      ac_send: () => sendCode(),
      ac_verify: () => verify(),
      ac_change: () => { A.form.step = 'email'; A.form.msg = ''; signInSheet(); },
      ac_apple: () => appleIn(),
      ac_age: el => setAge(el.dataset.v),
      ac_agepick: () => ageSheet(),
      ac_mix: () => { A.pend = null; A.pendF = ''; const on = !!$('#ac-account'); W.EchoWhoUI.mix(() => { if (on && $('#ac-account')) accountSheet(); changed(); }, () => {}); },
      ac_consent: () => { A.consentRe = false; A.first = 0; refresh().then(() => consentSheet()); },
      ac_consent_send: () => consentSend(),
      ac_consent_check: () => consentCheck(true),
      ac_consent_again: () => { A.consentRe = true; consentSheet(); },
      ac_member: () => { if (!memberDoor() && signed()) { shutSheet('talk', null); return; } memberSheet(''); },
      ac_prices: () => memberSheet(A.mfocus),
      ac_buy: el => buy(el.dataset.k),
      ac_packs: () => packSheet(),
      ac_pack: el => buyPack(el.dataset.id),
      ac_restore: () => restore(),
      ac_manage: () => manage(),
      ac_account: () => accountSheet(),
      ac_signout: () => signOut().then(() => { if ($('#ac-account')) accountSheet(); }),
      ac_delete: () => G.parentOk(t('ac.d.h'), () => deleteSheet(1)),
      ac_delete_next: () => deleteSheet(2),
      ac_delete_go: () => deleteGo(),
      ac_rep_reason: el => { if (A.rep) { A.rep.reason = el.dataset.v; const note = ($('#ac-note') || {}).value || ''; reportSheet(A.rep.o); const n = $('#ac-note'); if (n) n.value = note; } },
      ac_rep_send: () => reportSend(),
    };
  }

  W.EchoAccount = {
    // talk.js 聊到一半、发请求的时候服务器回「这里关了」：再问一次；「再查一次」也是它
    shutSeen: () => { if (Date.now() - O.at > 15000) askPub(true); }, shutAgain: () => askPub(true),
    // 这里开了什么（见「这里开了什么」那一段）。变了发 echo-open。openFor(功能) → Promise<开没开>：没问到的再问、要苹果点头的问一次，关着就出那一页
    shut, shutText, whoBody, adultOk, openFor,
    // who-ui.js 往大改的三道锁：能不能问苹果、问一次、是不是手机的主人
    canAge, askAge, owner, signOut,
    init, cfg: CFG, token, signed, sessionStamp, sameSession, me: () => A.me, refresh, askPub, wake, talkLeft, speechLang, talkLang, questLang, tipLang, aiK, need, ask, nudge, fix, post, noteQuota, lost,
    strip, settingsRow, gateWhy, failText, barText, barInfo, setupPage, setupSum, reportSheet, memberSheet: f => memberSheet(f || ''), signInSheet, accountSheet,
    reconcile, planName: () => planName(A.me), MIN_START, bankLeft, packSheet, outBlock, quotaFixLabel,
    // who-ui.js 用：删除账号那一页、有没有会员或者没用完的加时
    deleteSheet: () => deleteSheet(1), hasPaid,
    talkUse, packsOn: () => packsOn() && mayPack(),   // 家长页「这一周」下面的「⏱️ 加时」看 packsOn（这台手机能买加时包）
  };
})();
