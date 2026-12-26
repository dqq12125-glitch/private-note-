// 回声岛 · 怪兽对战：用英语念咒语攻击，听懂对手的咒语来防御，收服、升级、进化
(function () {
  'use strict';

  // ---------- 界面文字（i18n.js 字表；键前缀 b.） ----------
  // 2026-11-19 搬进来：中文界面和以前一字不差。tx 纯文字（toast、textContent），hx 拼进 innerHTML（参数先转义）。
  // 内容（英文句子的中文意思、怪兽 / 招式的中文名）不搬：显示时走 gloss（英语界面不显示）；道具、属性、状态这种有 zh / en 两个名字的走 label
  const I18N = window.EchoI18n;
  const tx = (k, p) => (I18N ? I18N.t(k, p) : k), hx = (k, p) => (I18N ? I18N.h(k, p) : k);
  const gloss = o => (I18N ? I18N.gloss(o) : (o && o.zh) || null);
  const label = o => (I18N ? I18N.label(o) : (o && o.zh) || '');
  const isZh = () => !I18N || I18N.lang() === 'zh';
  // 中文名放在英文名后面的括号里：「Bubbly（泡泡）」；英语界面没有中文意思，就什么都不加
  const zhOf = o => { const g = gloss(o); return g ? tx('b.zhName', { zh: g }) : ''; };
  if (I18N) I18N.add({
    zh: {
      // 幻彩 / 这里的怪兽（2026-12-07）
      'b.sk.row': '🎨 幻彩', 'b.sk.orig': '原色', 'b.sk.rare': ['常见', '少见', '稀有'],
      'b.sk.hint': '点一个颜色换上，再点一下换回原色。没有的可以用金币买，打赢野外的怪兽也有机会掉落。',
      'b.sk.lock': '{name}，{n} 金币，还没有', 'b.sk.buy.t': '买下幻彩', 'b.sk.buy.p': '花 {n} 金币买下 {name}？', 'b.sk.buy.have': '你现在有 {n} 金币。', 'b.sk.buy.yes': '买下', 'b.sk.buy.no': '再想想',
      'b.sk.need': '金币不够，还差 {n} 金币', 'b.sk.bought': '🎨 买到了 {skin}，已经换上！',
      'b.sk.worn.toast': '{name} 换上了 {skin}', 'b.sk.off.toast': '{name} 换回了原色',
      'b.sk.drop.t': '✨ 掉落幻彩！', 'b.sk.drop.p': '{fam} 一家有了新颜色：{name}', 'b.sk.drop.keep': '收下', 'b.sk.drop.wear': '给 TA 换上',
      'b.sk.full': '「{fam}」一家的幻彩已经收齐了，送你 {n} 金币！',
      'b.md.line': '📖 {hab}：已收服 {n}/{m}', 'b.md.line.left': '📖 {hab}：已收服 {n}/{m}，还差 {k} 种', 'b.md.line.done': '📖 {hab}：已收服 {n}/{m}，收齐了！去领奖励',
      'b.md.reward.t': '📖 收齐啦！', 'b.md.reward.coins': '🪙 +{n} 金币',
      'b.zhName': '（{zh}）', 'b.q': '？', 'b.sep.list': '、', 'b.sep.comma': '，', 'b.sep.semi': '；',
      'b.task': ['🗣 说单词', '📜 念句子', '💬 对话大招'], 'b.tier': ['小招', '中招', '大招'],
      'b.eff.weak': '打中弱点！', 'b.eff.barely': '几乎没用', 'b.eff.low': '不太管用',
      'b.sup.roar': '对手攻击↓', 'b.sup.guard': '自己防御↑↑', 'b.sup.power': '自己攻击↑↑', 'b.sup.speed': '自己速度↑↑', 'b.sup.chill': '对手速度↓↓', 'b.sup.spooky': '对手防御↓↓',
      'b.sup.sleep': '让对手睡着', 'b.sup.poison': '让对手中毒', 'b.sup.para': '让对手麻痹', 'b.sup.burn': '让对手烧伤', 'b.sup.confuse': '让对手混乱', 'b.sup.heal': '回复一半体力',
      'b.st.brn': '被烧伤了！每回合都会掉血🔥', 'b.st.psn': '中毒了！每回合都会掉血☠️', 'b.st.par': '麻痹了！有时候会动不了⚡', 'b.st.slp': '睡着了💤', 'b.st.frz': '被冻住了🧊', 'b.st.conf': '混乱了！有时候会撞到自己😵',
      'b.item.ball': '收服野生怪兽', 'b.item.superball': '更容易收服', 'b.item.potion': '回复 40% 体力', 'b.item.superpotion': '回复 80% 体力', 'b.item.revive': '让累倒的怪兽恢复一半体力',
      'b.item.repel': '100 步内野生怪兽听不见你，不会跑出来', 'b.item.rope': '从洞穴里一下回到洞口', 'b.item.antidote': '治好中毒', 'b.item.burnheal': '治好烧伤', 'b.item.paraheal': '治好麻痹',
      'b.item.awakening': '叫醒睡着的怪兽', 'b.item.iceheal': '治好冰冻', 'b.item.fullheal': '治好所有异常状态', 'b.item.expshare': '戴着它，没出场的怪兽也在旁边听，能分到一半经验',
      'b.item.rod': '对着水按 A 钓鱼', 'b.item.bike': '骑车走得快一倍（右上角 🚲 按钮）', 'b.item.dowsing': '藏起来的道具会一闪一闪', 'b.item.stone': '进化曲：放给某些怪兽听，它就会进化',
      'b.item.hm': '回声技能「{skill}」{icon}（菜单 → 回声技能）', 'b.item.ticket': '坐渡轮去别的岛',
      'b.boss': ['鹦鹉船长', '彩虹蟹', '海龟奶奶', '猫头鹰校长', '八爪博士', '火烈鸟乐手', '闹钟公鸡', '河豚派对王', '鳄鱼巡查员', '鲨鱼纪律官', '海狮教练', '天气鲸', '回忆巨龙'],
      'b.fr': '亲密度', 'b.type': '{t}系', 'b.shiny': '稀有色', 'b.hp': '体力', 'b.xp': '经验',
      // 首页「怪兽冒险」
      'b.home.new.t': '新的冒险', 'b.home.new.p': '你刚搬到回声群岛最南边的你好岛。这里的怪兽听得懂英语——话说得越清楚，怪兽就越强。<br>回声博士好像遇到麻烦了……',
      'b.home.start': '🌅 开始冒险', 'b.home.clock': '手机日期被改过，先改回来', 'b.home.steps': '还差 {n} 步就能去冒险',
      'b.home.stats': 'HP {hp} · 攻击 {atk}', 'b.home.evo': ' · Lv {lv} 会进化',
      'b.home.mons': '🐾 我的怪兽 {n}', 'b.home.dex': '📖 怪兽手册 {a}/{b}', 'b.home.balls': '🔮 回声球 {n}',
      'b.home.continue': '继续冒险', 'b.home.go': '出发去冒险！',
      'b.gym.t': '🏅 下一枚徽章（{isle}）', 'b.gym.p': '岛主{leader}要你先学好课本：还差 <b>{unit}</b> 的 BOSS（课本 BOSS {done}/{need}）', 'b.gym.go': '📚 去闯关练习',
      'b.leg.t': '✨ 传说的线索', 'b.leg.name': '<b>{name}</b>：', 'b.leg.caught': '已经收服了！', 'b.leg.task': '{task}（{have}/{need}）', 'b.leg.done': ' · 到户外走走，它会来找你！',
      'b.home.tip': '走进草丛会遇到野生怪兽，路上的训练师看到你就会来挑战。<br>打败每个小镇的岛主拿到徽章，守卫才会让你去下一个小镇。岛主会先看你课本学到哪了：要先在「📚 闯关练习」打败对应单元的 BOSS。',
      'b.home.fly': '✈️ 飞回去过的小镇',
      'b.home.foot': '🏅 徽章 {a} / {b} · <button class="link" data-act="mBag">🎒 背包</button> · <button class="link" data-act="report">📊 学习周报</button> · 在「📚 闯关练习」每通关一关送 1 个回声球，三星送 2 个。',
      // 选初始怪兽、说话、麦克风
      'b.st.say': '想让它当你的伙伴，就对它大声说：', 'b.st.other': '再看看别的', 'b.st.retry': '再试一次：be my partner!', 'b.st.joined': '🎉 {name} 成为了你的伙伴！',
      'b.mic.say': '点麦克风，大声说', 'b.mic.read': '点麦克风，大声念出来', 'b.mic.on': '正在听……', 'b.mic.listen': '正在听……说完会自动停止', 'b.mic.start': '开始说话',
      'b.mic.again': '没听清，再大声一点', 'b.mic.closer': '没听清，靠近一点、大声一点再试一次', 'b.mic.try': '（第 {n}/3 次）',
      'b.said': '🎤 我说了！', 'b.listen': '🔊 听一遍', 'b.hear': '听', 'b.hearModel': '听示范', 'b.hearAgain': '再听一遍', 'b.hearQ': '再听一遍问题',
      'b.skip': '先跳过', 'b.skipAi': '📶 先跳过（已放进复习，联网后要补说）', 'b.heard': '我听到：“{t}”',
      'b.need.starter': '先选一只初始怪兽吧', 'b.need.rest': '怪兽们都没力气了，先去休息站休息',
      // 对战画面
      'b.leave': '离开战斗', 'b.title.wild': '野外对战', 'b.title.trainer': '训练师 {name}', 'b.title.leader': '岛主 {name}', 'b.title.zone': '第 {n} 区 · {isle}',
      'b.energy': '能量，攒满 3 格可以放大招', 'b.foeLeft': '对手剩下的怪兽',
      'b.stat.atk': '攻', 'b.stat.def': '防', 'b.stat.spd': '速', 'b.stat.atkL': '攻击', 'b.stat.defL': '防御', 'b.stat.spdL': '速度',
      'b.in.shiny': '✨ 闪闪发光的！', 'b.in.wild': '前面跳出来一只 <b>{name}</b>{zh}！', 'b.in.shinyToast': '✨ 是稀有色的 {name}！颜色和平常不一样，很少见哦',
      'b.in.foe': '{who}：“<b>{name}</b>，该你了！”', 'b.in.next': '{who}：“还没完！<b>{name}</b>，该你了！”', 'b.go': '<b>{name}</b>，上场！', 'b.rest': '<b>{name}</b>，先休息一下！',
      'b.selfWake': '{icon}{name} 自己恢复了！', 'b.menu': '念对英语，<b>{name}</b> 就出招！',
      // 别的语言的课（tools/course/ENGINE.md）：写着「英语」的几句换成这门语言（i18n.js 的 variant，{lang} 是语言名）
      'b.menu.c': '念对{lang}，<b>{name}</b> 就出招！', 'b.t.word.c': '🗣 说出图上的{lang}，发动 <b>{mv}</b>', 'b.talk.p.c': '每天用{lang}和它说一句，它会越来越喜欢你。亲密度 {h}',
      'b.home.new.p.c': '你刚搬到回声群岛最南边的你好岛。这里的怪兽听得懂{lang}——话说得越清楚，怪兽就越强。<br>回声博士好像遇到麻烦了……',
      'b.mv.strong': '克制', 'b.mv.low': '较弱', 'b.mv.lock': '攒满 3 格能量',
      'b.catch': '🔮 收服', 'b.catch.weak': ' · 先打虚弱', 'b.switch': '🔄 换怪兽', 'b.bag': '🎒 背包',
      'b.wake.slp': '<b>{name}</b> 睡着了💤！大声喊它，念得越准越容易叫醒。', 'b.wake.frz': '<b>{name}</b> 被冻住了🧊！大声喊它，念得越准越容易化开。',
      'b.use': '用', 'b.back': '返回', 'b.close': '关闭', 'b.ok': '好了', 'b.okay': '好的',
      'b.bbag.t': '🎒 背包', 'b.bbag.p': '给 <b>{name}</b> 用道具（体力 {hp} / {max}{st}）。用道具会用掉这一回合。',
      'b.hpOf': '体力 {hp} / {max}', 'b.sw.go': '换它上场', 'b.sw.t': '🔄 换哪只上场？', 'b.sw.p': '换怪兽会用掉这一回合。',
      'b.why.listen': '没听出来', 'b.why.unheard': '没听清', 'b.why.wrong': '说成了错误的回答', 'b.why.pick': '选错了回答', 'b.why.miss': '没念准', 'b.why.unclear': '念得不够清楚',
      'b.pick.short': '听完再选', 'b.pick.read': '看原文选',
      'b.menu.say': '用{lang}说出来，让 <b>{name}</b> 出招！',
      'b.menu.hear': '听{lang}，选出意思，让 <b>{name}</b> 出招！',
      'b.menu.move': '给 <b>{name}</b> 选一招！',
      'b.read.mean': '看原文，选意思',
      'b.read.same': '看原文，选相同的',
      'b.read.answer': '看问题，选回答',
      'b.read.block': '选对就能挡住！',
      'b.read.ok': '答对了！',
      'b.read.wrong': '差一点，看看正确答案',
      'b.pick.byEar': '听一听，选出听到的',
      'b.pick.reply': '听问题，选回答',
      'b.read.say': '看问题，说出回答',
      'b.read.retry': '看看原文，再说一次',
      'b.l.right': '👂 听对了！（这回合不能暴击）', 'b.l.wrong': '没听出来，听一下正确的 👂',
      'b.noBalls': '回声球用完了！去「闯关练习」通关就能拿到，或者去商店买',
      'b.ball.t': '用哪种球？', 'b.ball.n': '🔮 回声球 ×{n}', 'b.ball.s': '💠 金回声球 ×{n}',
      // 招式面板
      'b.l.eng': '📱 手机的语音识别出了点问题，不怪你：', 'b.l.owe.eng': '这一句已放进复习，过一会儿再说',
      'b.l.down': '📶 AI 打分暂时用不了：', 'b.l.ult': '听对手的问题，点出正确的回答', 'b.l.word': '听一听，点出你听到的词', 'b.l.sent': '听一听，点出你听到的咒语', 'b.l.use': '，发动 <b>{mv}</b>（这回合不能暴击）',
      'b.l.owe': '联网以后这一句要在复习里补说', 'b.l.catch': '<b>{name}</b> 已经很虚弱了，听准收服咒语！', 'b.l.hit': '听准了才能打中！', 'b.l.toast': '📶 AI 打分暂时用不了：这回合听一听、点出来',
      'b.back.move': '换个技能',
      // 新手照顾（game.js 的「🤝 新手照顾」）：没学过的先教再考、念不准改成听
      'b.g.word': '🗣 先听一遍，跟着念，发动 <b>{mv}</b>', 'b.g.cue': '🗣 看图和首字母，说出这个词，发动 <b>{mv}</b>', 'b.g.read': '👂 先听一遍，再点麦克风跟着念',
      'b.n.word': '🆕 新词：先听一遍，跟着念，发动 <b>{mv}</b>', 'b.n.sent': '🆕 新句子：先听一遍，跟着念，发动 <b>{mv}</b>', 'b.res.new': '📖 这一场新学的（点一下再听）',
      'b.g.retry': '{n} 分，还差一点。再听一遍，跟着念一次{nc}',
      'b.g.fb': '👂 没关系，这次用耳朵：听一听，点出你听到的', 'b.g.fb.ult': '👂 没关系，这次用耳朵：听问题，点出正确的回答', 'b.g.fb.foot': '点对了照常出招',
      'b.def.teach': '🛡️ 它念的就是这个词。选出它的意思就能挡住', 'b.def.teachEn': '🛡️ 它念的就是这个词。点出这个词就能挡住',
      'b.t.word': '🗣 说出图上的英文，发动 <b>{mv}</b>', 'b.hint.hear': '💡 听一下答案（这次就不能暴击了）', 'b.hint.see': '💡 看一下答案（这次就不能暴击了）',
      'b.blind': '🔥 不看字念（念对伤害 ×1.5）', 'b.t.mem': '🧠 凭记忆念出咒语，发动 <b>{mv}</b>', 'b.t.cue': '📜 看首字母，念出咒语，发动 <b>{mv}</b>', 'b.t.sent': '📜 大声念出咒语，发动 <b>{mv}</b>', 'b.t.blindOn': ' · 🔥 念对伤害 ×1.5',
      'b.t.ult.mem': '💬 大招 <b>{mv}</b>：听懂对手的问题，凭记忆大声回答！', 'b.t.ult.sr': '💬 大招 <b>{mv}</b>：听懂对手的问题，大声说出正确回答！', 'b.t.ult.self': '💬 大招 <b>{mv}</b>：听懂对手的问题，先选出正确回答，再大声说出来！',
      'b.showOpts': '👀 看看可以怎么回答（这次就不能暴击了）', 'b.optHear': '点选项可以先听一听',
      'b.t.wake': '📣 大声喊它！', 'b.t.catch': '🔮 念出收服咒语，把它装进回声球！',
      'b.rate.0': '😅 没念好', 'b.rate.1': '🙂 还行', 'b.rate.2': '😎 很准',
      'b.self.ult': '先点出正确的回答', 'b.self.rate': '大声念出来，然后诚实地给自己打分', 'b.self.picked': '选对了！现在大声说出这句回答，再打个分',
      'b.tip.catch': '<b>{name}</b> 已经很虚弱了，快收服它！', 'b.tip.sup': '念得清楚，辅助招式才会成功！', 'b.tip.hit': '念得越准，伤害越高；念得特别准会<b>暴击</b>！',
      'b.noSr': '这里用不了语音识别，改成自己念、自己打分',
      'b.ult.retry1': '没对上。看看这几个回答，把对的那句大声说出来（最后一次机会，这次不能暴击了）', 'b.ult.retry2': '没对上任何一个回答，再说一次（最后一次机会，这次不能暴击了）',
      'b.retry': '{n} 分，没念准，再试一次（最后一次机会{nc}）', 'b.retry.nc': '，这次不能暴击了',
      'b.rev.good': '念得很准！', 'b.rev.hear': '听一下正确的读法 👂',
      // 对战里的消息
      'b.faster': '<b>{name}</b> 速度更快，抢先出手！',
      'b.ca.slp': '<b>{name}</b> 正在呼呼大睡💤', 'b.ca.frz': '<b>{name}</b> 被冻住了，动不了🧊', 'b.ca.woke': '<b>{name}</b> 醒过来了！',
      'b.ca.par': '<b>{name}</b> 身体麻痹，动不了！⚡', 'b.ca.confEnd': '<b>{name}</b> 不再混乱了。', 'b.ca.confHit': '<b>{name}</b> 晕头转向，撞到了自己！',
      'b.ca.obey': '<b>{name}</b> 等级太高，不太听你的话，在发呆……（多拿徽章它就会听话了）',
      'b.eor.brn': '<b>{name}</b> 被烧伤了，好烫！🔥', 'b.eor.psn': '<b>{name}</b> 中毒了，好难受……☠️', 'b.got': '<b>{name}</b> {got}',
      'b.stg.maxUp': '<b>{name}</b> 的{stat}已经不能再提高了。', 'b.stg.maxDown': '<b>{name}</b> 的{stat}已经不能再降低了。',
      'b.stg.up2': '<b>{name}</b> 的{stat}大幅提高了！', 'b.stg.up1': '<b>{name}</b> 的{stat}提高了！', 'b.stg.down2': '<b>{name}</b> 的{stat}大幅降低了！', 'b.stg.down1': '<b>{name}</b> 的{stat}降低了！',
      'b.noEffect': '但是没有效果……', 'b.hpFull': '体力已经是满的了。', 'b.healed': '<b>{name}</b> 恢复了体力！',
      'b.rule.words': '📖 单词擂主的规则：你的小招伤害 ×1.5', 'b.rule.listen': '👂 听力擂主的规则：防御只有 8 秒，要听得快！',
      'b.rule.clear': '🗣️ 口语擂主的规则：念得很准伤害 ×1.6，一般只有 ×0.8', 'b.rule.talk': '💬 对话擂主的规则：一上场就有 3 格能量，可以直接放大招！',
      'b.used': '<b>{name}</b> 使用了 <b>{mv}</b>！', 'b.supFail': '咒语{why}，<b>{mv}</b> 失败了！',
      'b.crit': '暴击！', 'b.fx.perfect': '完美！', 'b.fx.good': '说得好！', 'b.fx.combo': '{n} 连击', 'b.nocrit': '不能暴击', 'b.hint.s': '提示', 'b.opts.s': '看选项', 'b.lbl.mem': '🔥 凭记忆', 'b.lbl.block': '挡住了',
      'b.hit.critBlind': '不看字也念得超准，<b>暴击</b>！', 'b.hit.crit': '发音超准，<b>暴击</b>！', 'b.hit.blind': '🔥 不看字也念对了，威力 ×1.5！', 'b.hit.graze': '咒语有点含糊，只擦伤了它。', 'b.hit.ok': '打中了！',
      'b.hit.weak': '属性克制，打中弱点！', 'b.hit.low': '属性不太对，不太管用。', 'b.miss': '咒语{why}，攻击落空了！',
      'b.wk.slp': '<b>{name}</b> 被你叫醒了！下一回合可以出招。', 'b.wk.frz': '<b>{name}</b> 身上的冰化开了！下一回合可以出招。',
      'b.wk.no.slp': '<b>{name}</b> 还是没醒……{tip}', 'b.wk.no.frz': '<b>{name}</b> 还是冻着……{tip}', 'b.wk.tip.clear': '喊得再清楚一点！', 'b.wk.tip.next': '下回合再试试。',
      'b.foePotion': '{who} 给 <b>{name}</b> 用了药水！',
      'b.def.msg': '<b>{name}</b> 要用 <b>{mv}</b>{zh}了！听懂它的咒语来防御！', 'b.def.msgUlt': '<b>{name}</b> 要用 <b>{mv}</b>{zh}了！<b>这是大招！</b>听懂它的咒语来防御！',
      'b.def.h': '🛡️ 它念的咒语是什么意思？选对就能挡住', 'b.def.hEn': '🛡️ 它念的是哪一句？选对就能挡住',
      'b.def.ok': '🛡️ <b>防住了！</b>', 'b.def.okSup': '它的招式没有效果。', 'b.def.okHit': '只受到一点点伤害。', 'b.def.late': '⏰ 来不及了！', 'b.def.wrong': '没听懂……', 'b.def.ans': '它念的是：<b>{ans}</b>',
      'b.hold': '💖 <b>{name}</b> 想着你，又站了起来！',
      // 升级、学招
      'b.lvup': '⬆️ {name} 升到了 Lv {lv}！', 'b.learned': '✨ {name} 学会了 {mv}！',
      'b.learn.t': '{name} 能学一个新招式了！', 'b.learn.p': '它已经会 4 个招式了。要忘掉哪一个，换成 <b>{mv}</b>？', 'b.learn.no': '不学了',
      'b.learn.skip': '{name} 没有学 {mv}', 'b.learn.ok': '好，{mv} 换下来了！', 'b.learn.say': '现在大声教它新招式：',
      'b.learn.ai': '📶 AI 打分暂时用不了，先学会这一招', 'b.learn.again': '再清楚一点，再说一次！',
      'b.tired': '<b>{name}</b> 累得不能再战斗了！', 'b.down': '<b>{name}</b> 累倒了……',
      // 收服、结算
      'b.throw': '扔出回声球！', 'b.throw.s': '扔出金回声球！', 'b.caught': '🎉 收服成功！<b>{name}</b>{zh}成为了你的伙伴！',
      'b.free': '哎呀，<b>{name}</b> 挣脱了！', 'b.free.say': '收服咒语要念得清楚一点。', 'b.free.weak': '再把它打虚弱一点，或者让它睡着、麻痹再试试。',
      'b.win.badge': '🏅 拿到了 {isle} 徽章！', 'b.win.balls': '🔮 回声球 +3', 'b.win.obey': '🐾 等级 {n} 以下的怪兽都会听你的话', 'b.win.unlock': '🏝️ 新区域解锁：{isle}',
      'b.win.coins': '💰 金币 +{n}', 'b.win.xp': '⭐ 出战的怪兽获得经验 +{n}', 'b.win.share': '（共学耳机：其他队员也分到一半）',
      'b.win.box': '队伍已经有 6 只了，新伙伴被送到了电脑箱子里（去休息站的电脑换）。', 'b.win.team': '新伙伴已经加入队伍！',
      'b.win.leader': '{who}：“你太厉害了！这枚徽章是你的了！”', 'b.win.trainer': '{who}：“你真厉害！”', 'b.win': '胜利！',
      'b.res.caught': '收服成功！', 'b.res.leader': '打败岛主！', 'b.res.go': '继续冒险 ▶', 'b.res.again': '⚔️ 再战一场', 'b.res.home': '回基地',
      'b.streak': '🔥 今日打卡成功！已连续 {n} 天',
      'b.lose': '你的怪兽们都累倒了……', 'b.lose.t': '先去休息站休息一下',
      'b.lose.p': '休息站能让怪兽恢复体力、治好异常状态。<br>小窍门：多在草丛里打野生怪兽把等级练上去，<br>用<b>属性克制</b>的招式，或者先用辅助招式降低对手的攻击。', 'b.lose.go': '去休息站',
      'b.potion.hp': '用了{item}！<b>{name}</b> 恢复了体力。', 'b.potion.st': '用了{item}！<b>{name}</b> 恢复正常了。',
      // 进化、详情
      'b.evo.t': '看！{name} 在长大……', 'b.evo.p': '{name} 正在长大！', 'b.evo.ok': '太棒了！', 'b.evo.done': '太棒了！<b>{from}</b> 长成了 <b>{to}</b>{zh}！',
      // 别的课（.c）：按钮上的英语词换成这门语言的（{w}，台词翻译表的 terms.ui）
      'b.egg.c': '蛋 {w}', 'b.pc.box.c': '箱子 {n} {w} {n}', 'b.day.thanks.c': '谢谢 {w}',
      // 选伙伴没念准：别的课给要说的那一句（{w}）
      'b.st.retry.c': '再试一次：{w}',
      // 起昵称：昵称暂时还只能用拉丁字母，不说「英文名」
      'b.nick.t.c': '给 {name} 起个名字吧！', 'b.nick.ph.c': '自己输入名字（拉丁字母）', 'b.nick.tip.c': '名字暂时只能用拉丁字母 A–Z，最多 10 个', 'b.nick.bad.c': '名字暂时只能用拉丁字母 A–Z，比如 Kiki',
      'b.egg': '蛋 Egg', 'b.egg.tip': '带着它一起走路，它就会慢慢长大、孵出来。',
      'b.egg.far': '它好像还要很久才会孵出来。', 'b.egg.mid': '里面有动静了！', 'b.egg.near': '快孵出来了！它在里面动来动去。',
      'b.sum.evoLv': 'Lv {lv} 进化成 {name}', 'b.sum.xp': '经验 {a} / {b}', 'b.sum.max': '满级', 'b.sum.hp': '体力 HP', 'b.sum.atk': '攻击 ATK', 'b.sum.def': '防御 DEF', 'b.sum.spd': '速度 SPD',
      'b.sum.moves': '招式', 'b.sum.next': '以后还能学：{list}', 'b.sum.evo': '进化：{list}',
      'b.talk.done': '💬 今天聊过了', 'b.talk.go': '💬 和它说说话', 'b.nick.btn': '✏️ 起名字',
      // 起名字、说说话
      'b.nick.t': '给 {name} 起个英文名字吧！', 'b.nick.p': '选一个，也可以自己输入。', 'b.nick.ph': '自己输入英文名', 'b.nick.tip': '只能用英文字母，最多 10 个',
      'b.nick.keep': '不改了', 'b.nick.use': '就叫 {name}', 'b.nick.clear': '用回原名 {name}', 'b.nick.say': '大声告诉它新名字：', 'b.nick.back': '换一个名字',
      'b.nick.miss': '名字没听清，再试一次',
      'b.nick.done': '它现在叫 {name} 了！', 'b.nick.orig': '用回了原来的名字', 'b.nick.ai': '📶 AI 打分暂时用不了，名字先起好了', 'b.nick.bad': '要用英文字母写哦，比如 Kiki',
      'b.score.again': '{n} 分，再清楚一点！',
      'b.mood': ['它有点害羞地看着你。', '它歪着头听你说话。', '它开心地转了一圈。', '它蹭了蹭你的手。', '它高兴得跳了起来！', '它紧紧地贴着你，最喜欢你了！💖'],
      'b.talk.later': '今天已经聊过了，明天再来和它说说话吧。', 'b.talk.t': '和 {name} 说说话', 'b.talk.p': '每天用英语和它说一句，它会越来越喜欢你。亲密度 {h}', 'b.talk.no': '先不说',
      'b.talk.close': '很亲的怪兽：快倒下时有时会为你坚持住，打起来也更用力。', 'b.talk.ok': '😊 好',
      // 怪兽幼儿园
      'b.day.take': '领回来', 'b.day.good': '💞 它们俩相处得很好（有相同的属性）。', 'b.day.bad': '它们俩不太合得来（没有相同的属性），不会有蛋。', 'b.day.leave': '寄养',
      'b.day.t': '🏡 怪兽幼儿园', 'b.day.p': '把两只怪兽寄养在这里，它们会跟着爷爷奶奶长大（每走 100 步长 1 级）。两只有相同属性的话，过一阵子会发现一个蛋！',
      'b.day.egg': '发现了一个蛋！', 'b.day.egg.s': '是它们俩留下的', 'b.day.eggTake': '收下', 'b.day.in': '寄养中 {n} / 2', 'b.day.none': '还没有寄养的怪兽。',
      'b.day.pick': '从队伍里选一只寄养', 'b.day.keep': '队伍里至少要留一只能战斗的怪兽。', 'b.day.thanks': '谢谢 Thank you!',
      'b.day.back': '🏡 {name} 回来了！', 'b.day.backLv': '🏡 {name} 回来了，长到了 Lv {lv}！', 'b.day.gotEgg': '🥚 得到了一个蛋！放在队伍里走路就会孵出来',
      // 手册的出没地点
      'b.hab.weed': '海草', 'b.hab.cave': '洞穴', 'b.hab.grass': '草丛', 'b.hab.water': '水上 / 钓鱼',
      'b.hab.one': '<b>{name}</b>（{how}）', 'b.hab.more': ' 等 {n} 个地方', 'b.hab.legend': '传说中的怪兽，只在特别的地方出现。', 'b.hab.starter': '在{isle}找回声博士。',
      'b.hab.from': '由 <b>{from}</b> 进化而来。', 'b.hab.fromAt': '由 <b>{from}</b> 进化而来；{base} 在 <b>{place}</b> 出没。',
      'b.hab.sight': '平时在野外很难遇到，偶尔会出现在回声博士告示板的「🔎 今日目击」里。', 'b.hab.none': '在第一年的群岛上还没有发现它。', 'b.hab.t': '📍 出没地点：',
      // 队伍、电脑箱子、背包
      'b.inTeam': '队伍中', 'b.tiredOut': ' · 累倒了', 'b.more': '详情', 'b.lead': '⭐ 主力', 'b.setLead': '设为主力',
      'b.team.t': '我的队伍 {n} / {max}', 'b.team.p': '主力先出场，倒下后队友自动接上。', 'b.team.box': '💻 电脑箱子里还有 {n} 只怪兽，去休息站的电脑可以换进队伍。',
      'b.pc.bench': '存进箱子', 'b.pc.join': '放进队伍', 'b.pc.move': '搬到…', 'b.pc.sort': '排序：', 'b.pc.lv': '等级', 'b.pc.no': '编号', 'b.pc.name': '名字', 'b.pc.new': '新来的',
      'b.pc.t': '💻 怪兽箱子', 'b.pc.tap': '点一下小图看看它。', 'b.pc.find': '找一找', 'b.pc.back': '箱子', 'b.pc.two': '不止一只', 'b.pc.swap': '和队伍里的谁换一换？', 'b.pc.keep': '不换了', 'b.pc.grown': '{mon}长大了！', 'b.pc.team': '队伍 {n} / {max}',
      'b.pc.box': '箱子 {n} Box {n}', 'b.pc.empty': '这个箱子是空的。', 'b.pc.close': '关闭电脑', 'b.pc.moveT': '把 {name} 搬到哪个箱子？', 'b.pc.boxN': '箱子 {n}',
      'b.on': '开着', 'b.off': '关着', 'b.ride': '骑', 'b.bag.t': '🎒 背包', 'b.bag.p': '💰 {n} 金币 · 道具可以在商店买，也可以在路上捡', 'b.bag.back': '返回背包',
      'b.useOn.t': '{icon} {item} 给谁用？', 'b.item.st': '{icon} {name} 恢复正常了', 'b.item.hp': '{icon} {name} 恢复了体力',
      // 怪兽手册、回声球
      'b.dex.page': '第 {p} / {n} 页', 'b.dex.t': '怪兽手册 {a} / {b}', 'b.dex.p': '收服或进化就能点亮，遇到过的会显示影子。点一只看它的介绍。',
      'b.dex.extra': '番外', 'b.dex.caught': '已收服', 'b.dex.seen': '见过', 'b.dex.none': '未发现', 'b.legend': '传说', 'b.dex.words': '名字里的英语：', 'b.dex.lock': '收服它就能看到完整的介绍。', 'b.dex.back': '返回手册',
      'b.balls.t': '回声球 × {n}', 'b.balls.p': '把野生怪兽打虚弱后，扔回声球并念出收服咒语，就能收服它。<br>在「📚 闯关练习」每通关一关送 1 个，三星送 2 个；打败岛主送 3 个。', 'b.balls.buy': '30 金币买 3 个',
      'b.flee.wild': '要逃跑吗？', 'b.flee.t': '要放弃挑战吗？', 'b.flee.p': '这场战斗不会有奖励。', 'b.flee.go': '离开', 'b.flee.stay': '继续战斗',
    },
    en: {
      'b.sk.row': '🎨 Colour skins', 'b.sk.orig': 'Original', 'b.sk.rare': ['Common', 'Uncommon', 'Rare'],
      'b.sk.hint': 'Tap a colour to wear it, tap again to go back to the original. Buy new ones with coins, or find them after wild battles.',
      'b.sk.lock': '{name}, {n} coins, not owned yet', 'b.sk.buy.t': 'Buy this skin', 'b.sk.buy.p': 'Spend {n} coins on {name}?', 'b.sk.buy.have': 'You have {n} coins.', 'b.sk.buy.yes': 'Buy', 'b.sk.buy.no': 'Not now',
      'b.sk.need': 'Not enough coins. You need {n} more.', 'b.sk.bought': '🎨 You got {skin} and put it on!',
      'b.sk.worn.toast': '{name} is wearing {skin}', 'b.sk.off.toast': '{name} is back to its own colours',
      'b.sk.drop.t': '✨ A colour skin dropped!', 'b.sk.drop.p': 'A new colour for the {fam} family: {name}', 'b.sk.drop.keep': 'Keep it', 'b.sk.drop.wear': 'Put it on now',
      'b.sk.full': 'You have every colour of the {fam} family. Here are {n} coins!',
      'b.md.line': '📖 {hab}: {n}/{m} caught', 'b.md.line.left': '📖 {hab}: {n}/{m} caught, {k} to go', 'b.md.line.done': '📖 {hab}: {n}/{m} caught. All done! Go and claim your reward',
      'b.md.reward.t': '📖 Area complete!', 'b.md.reward.coins': '🪙 +{n} coins',
      'b.zhName': ' ({zh})', 'b.q': '?', 'b.sep.list': ', ', 'b.sep.comma': ', ', 'b.sep.semi': '; ',
      'b.task': ['🗣 Say a word', '📜 Say a sentence', '💬 Answer it'], 'b.tier': ['Small move', 'Medium move', 'Big move'],
      'b.eff.weak': 'Weak spot!', 'b.eff.barely': 'Barely works', 'b.eff.low': 'Not so good',
      'b.sup.roar': 'Their ATK↓', 'b.sup.guard': 'Your DEF↑↑', 'b.sup.power': 'Your ATK↑↑', 'b.sup.speed': 'Your SPD↑↑', 'b.sup.chill': 'Their SPD↓↓', 'b.sup.spooky': 'Their DEF↓↓',
      'b.sup.sleep': 'Puts them to sleep', 'b.sup.poison': 'Poisons them', 'b.sup.para': 'Makes them numb', 'b.sup.burn': 'Burns them', 'b.sup.confuse': 'Makes them dizzy', 'b.sup.heal': 'Heals half HP',
      'b.st.brn': 'is burned! It loses HP every turn🔥', 'b.st.psn': 'is poisoned! It loses HP every turn☠️', 'b.st.par': 'is numb! Sometimes it cannot move⚡', 'b.st.slp': 'fell asleep💤', 'b.st.frz': 'is frozen🧊', 'b.st.conf': 'is dizzy! Sometimes it hits itself😵',
      'b.item.ball': 'Catches wild monsters', 'b.item.superball': 'Catches more easily', 'b.item.potion': 'Heals 40% HP', 'b.item.superpotion': 'Heals 80% HP', 'b.item.revive': 'Brings back a tired-out monster with half HP',
      'b.item.repel': 'For 100 steps, wild monsters cannot hear you and stay away', 'b.item.rope': 'Takes you from a cave straight back to its entrance', 'b.item.antidote': 'Cures poison', 'b.item.burnheal': 'Cures burns', 'b.item.paraheal': 'Cures numbness',
      'b.item.awakening': 'Wakes up a sleeping monster', 'b.item.iceheal': 'Thaws a frozen monster', 'b.item.fullheal': 'Cures every status problem', 'b.item.expshare': 'Monsters that did not battle listen too and get half the XP',
      'b.item.rod': 'Face the water and press A to fish', 'b.item.bike': 'Ride twice as fast (🚲 button, top right)', 'b.item.dowsing': 'Hidden items flash', 'b.item.stone': 'Growth song: play it to some monsters and they grow',
      'b.item.hm': 'Echo Skill "{skill}" {icon} (Menu → Echo Skills)', 'b.item.ticket': 'Takes the ferry to another island',
      'b.boss': ['Captain Polly', 'Crabby', 'Granny Turtle', 'Principal Owl', 'Doctor Octo', 'Flo', 'Rooster Rex', 'Puffy', 'Croc', 'Sharky', 'Coach Seal', 'Whaley', 'Memory Dragon'],
      'b.fr': 'Friendship', 'b.type': '{t}', 'b.shiny': 'Rare colour', 'b.hp': 'HP', 'b.xp': 'XP',
      'b.home.new.t': 'A new adventure', 'b.home.new.p': 'You just moved to Hello Island, at the south end of the Echo Islands. The monsters here understand English: the more clearly you speak, the stronger they are.<br>Professor Echo seems to need help…',
      'b.home.start': '🌅 Start the adventure', 'b.home.clock': 'The phone date was changed. Please change it back first', 'b.home.steps': { one: 'Finish {n} more task to start the adventure', other: 'Finish {n} more tasks to start the adventure' },
      'b.home.stats': 'HP {hp} · ATK {atk}', 'b.home.evo': ' · grows at Lv {lv}',
      'b.home.mons': '🐾 My monsters {n}', 'b.home.dex': '📖 Monster Book {a}/{b}', 'b.home.balls': '🔮 Echo Balls {n}',
      'b.home.continue': 'Keep exploring', 'b.home.go': "Let's go!",
      'b.gym.t': '🏅 Next badge ({isle})', 'b.gym.p': 'Isle Master {leader} wants you to study first: beat the boss level of <b>{unit}</b> (textbook bosses {done}/{need})', 'b.gym.go': '📚 Go to Practice',
      'b.leg.t': '✨ Legend Clues', 'b.leg.name': '<b>{name}</b>: ', 'b.leg.caught': 'Caught!', 'b.leg.task': '{task} ({have}/{need})', 'b.leg.done': ' · Go outside. It will come to find you!',
      'b.home.tip': 'Walk into tall grass to meet wild monsters. Trainers on the road come to battle you when they see you.<br>Beat each town\'s Isle Master to get a badge. Then the guard lets you go to the next town. Isle Masters check your textbook first: beat the boss level of the matching unit in "📚 Practice".',
      'b.home.fly': '✈️ Fly back to a town',
      'b.home.foot': '🏅 Badges {a} / {b} · <button class="link" data-act="mBag">🎒 Bag</button> · <button class="link" data-act="report">📊 Weekly Report</button> · Each level you clear in "📚 Practice" gives 1 Echo Ball, 3 stars give 2.',
      'b.st.say': 'To make it your partner, say this to it aloud:', 'b.st.other': 'Look at another one', 'b.st.retry': 'Try again: be my partner!', 'b.st.joined': '🎉 {name} joined your team!',
      'b.mic.say': 'Tap the mic and say it aloud', 'b.mic.read': 'Tap the mic and say it aloud', 'b.mic.on': 'Listening…', 'b.mic.listen': 'Listening… It stops when you finish', 'b.mic.start': 'Start speaking',
      'b.mic.again': "I didn't catch that. A bit louder, please", 'b.mic.closer': "I didn't catch that. Come closer, speak louder and try again", 'b.mic.try': ' (try {n}/3)',
      'b.said': '🎤 I said it!', 'b.listen': '🔊 Listen', 'b.hear': 'Listen', 'b.hearModel': 'Listen to the example', 'b.hearAgain': 'Listen again', 'b.hearQ': 'Listen to the question again',
      'b.skip': 'Skip for now', 'b.skipAi': '📶 Skip for now (saved for review: say it when you are online)', 'b.heard': 'I heard: "{t}"',
      'b.need.starter': 'Choose your first monster first', 'b.need.rest': 'Your monsters are too tired. Rest at a Rest Stop first',
      'b.leave': 'Leave the battle', 'b.title.wild': 'Wild battle', 'b.title.trainer': 'Trainer {name}', 'b.title.leader': 'Isle Master {name}', 'b.title.zone': 'Area {n} · {isle}',
      'b.energy': 'Energy: fill all 3 to use a big move', 'b.foeLeft': "Opponent's monsters left",
      'b.stat.atk': 'ATK', 'b.stat.def': 'DEF', 'b.stat.spd': 'SPD', 'b.stat.atkL': 'Attack', 'b.stat.defL': 'Defence', 'b.stat.spdL': 'Speed',
      'b.in.shiny': '✨ It sparkles! ', 'b.in.wild': 'A wild <b>{name}</b>{zh} jumped out!', 'b.in.shinyToast': '✨ A rare-colour {name}! Its colours are different. That is very rare!',
      'b.in.foe': '{who}: "<b>{name}</b>, your turn!"', 'b.in.next': '{who}: "Not over yet! <b>{name}</b>, your turn!"', 'b.go': '<b>{name}</b>, your turn!', 'b.rest': '<b>{name}</b>, take a rest!',
      'b.selfWake': '{icon}{name} is fine again!', 'b.menu': 'Say the English right, and <b>{name}</b> makes a move!',
      'b.menu.c': 'Say the {lang} right, and <b>{name}</b> makes a move!', 'b.t.word.c': '🗣 Say the {lang} for the picture to use <b>{mv}</b>', 'b.talk.p.c': 'Say one {lang} sentence to it every day, and it will like you more and more. Friendship {h}',
      'b.home.new.p.c': 'You just moved to Hello Island, at the south end of the Echo Islands. The monsters here understand {lang}: the more clearly you speak, the stronger they are.<br>Professor Echo seems to need help…',
      'b.mv.strong': 'Strong', 'b.mv.low': 'Weak', 'b.mv.lock': 'Fill 3 energy',
      'b.catch': '🔮 Catch', 'b.catch.weak': ' · weaken it first', 'b.switch': '🔄 Switch', 'b.bag': '🎒 Bag',
      'b.wake.slp': '<b>{name}</b> is asleep💤! Call it loudly. The clearer you say it, the easier it wakes up.', 'b.wake.frz': '<b>{name}</b> is frozen🧊! Call it loudly. The clearer you say it, the faster the ice melts.',
      'b.use': 'Use', 'b.back': 'Back', 'b.close': 'Close', 'b.ok': 'OK', 'b.okay': 'OK',
      'b.bbag.t': '🎒 Bag', 'b.bbag.p': 'Use an item on <b>{name}</b> (HP {hp} / {max}{st}). Using an item takes this turn.',
      'b.hpOf': 'HP {hp} / {max}', 'b.sw.go': 'Send it in', 'b.sw.t': '🔄 Which one goes in?', 'b.sw.p': 'Switching takes this turn.',
      'b.why.listen': 'not heard right', 'b.why.unheard': 'not heard clearly', 'b.why.wrong': 'the wrong answer', 'b.why.pick': 'the wrong choice', 'b.why.miss': 'not said right', 'b.why.unclear': 'not clear enough',
      'b.pick.short': 'Listen and pick', 'b.pick.read': 'Read and pick',
      'b.menu.say': 'Say the phrase in {lang} to have <b>{name}</b> attack!',
      'b.menu.hear': 'Listen to the {lang} phrase and pick its meaning so <b>{name}</b> can attack!',
      'b.menu.move': 'Choose a move for <b>{name}</b>!',
      'b.read.mean': 'Read and choose the meaning',
      'b.read.same': 'Read and find the match',
      'b.read.answer': 'Read and choose a reply',
      'b.read.block': 'Choose correctly to block!',
      'b.read.ok': 'Correct!',
      'b.read.wrong': 'Not quite. Check the correct answer.',
      'b.pick.byEar': 'Listen and choose what you hear',
      'b.pick.reply': 'Listen and choose a reply',
      'b.read.say': 'Read the question and answer aloud',
      'b.read.retry': 'Read it and try again',
      'b.l.right': '👂 You heard it right! (No power hit this turn)', 'b.l.wrong': 'Not quite. Listen to the right one 👂',
      'b.noBalls': 'No Echo Balls left! Clear levels in "Practice" to get more, or buy some at the shop',
      'b.ball.t': 'Which ball?', 'b.ball.n': '🔮 Echo Ball ×{n}', 'b.ball.s': '💠 Gold Echo Ball ×{n}',
      'b.l.eng': '📱 The phone\'s speech recognition had a problem. It was not you: ', 'b.l.owe.eng': 'This one is saved to review. Say it again in a while',
      'b.l.down': '📶 AI scoring is not working right now: ', 'b.l.ult': "listen to the opponent's question and tap the right answer", 'b.l.word': 'listen and tap the word you hear', 'b.l.sent': 'listen and tap the spell you hear', 'b.l.use': ' to use <b>{mv}</b> (no power hit this turn)',
      'b.l.owe': 'When you are online, say this one again in review', 'b.l.catch': '<b>{name}</b> is very weak. Listen for the catch spell!', 'b.l.hit': 'Listen carefully to hit!', 'b.l.toast': '📶 AI scoring is not working right now: this turn, listen and tap',
      'b.back.move': 'Choose another move',
      'b.g.word': '🗣 Listen first, then say it to use <b>{mv}</b>', 'b.g.cue': '🗣 Use the picture and the first letters. Say the word to use <b>{mv}</b>', 'b.g.read': '👂 Listen first, then tap the mic and say it',
      'b.n.word': '🆕 New word. Listen first, then say it to use <b>{mv}</b>', 'b.n.sent': '🆕 New sentence. Listen first, then say it to use <b>{mv}</b>', 'b.res.new': '📖 New in this battle (tap to hear again)',
      'b.g.retry': { one: '{n} point. Almost there. Listen again and say it once more{nc}', other: '{n} points. Almost there. Listen again and say it once more{nc}' },
      'b.g.fb': '👂 No problem. Use your ears this time: listen and tap what you hear', 'b.g.fb.ult': '👂 No problem. Use your ears this time: listen to the question and tap the right answer', 'b.g.fb.foot': 'A right answer makes the move',
      'b.def.teach': '🛡️ This is the word it said. Choose its meaning to block it', 'b.def.teachEn': '🛡️ This is the word it said. Tap the same word to block it',
      'b.t.word': '🗣 Say the English for the picture to use <b>{mv}</b>', 'b.hint.hear': '💡 Hear the answer (no power hit this time)', 'b.hint.see': '💡 See the answer (no power hit this time)',
      'b.blind': '🔥 Say it without looking (×1.5 damage if right)', 'b.t.mem': '🧠 Say the spell from memory to use <b>{mv}</b>', 'b.t.cue': '📜 Use the first letters, say the spell and use <b>{mv}</b>', 'b.t.sent': '📜 Say the spell aloud to use <b>{mv}</b>', 'b.t.blindOn': ' · 🔥 ×1.5 damage if right',
      'b.t.ult.mem': '💬 Big move <b>{mv}</b>: understand the question and answer aloud from memory!', 'b.t.ult.sr': '💬 Big move <b>{mv}</b>: understand the question and say the right answer aloud!', 'b.t.ult.self': '💬 Big move <b>{mv}</b>: understand the question, choose the right answer, then say it aloud!',
      'b.showOpts': '👀 See possible answers (no power hit this time)', 'b.optHear': 'Tap an answer to hear it first',
      'b.t.wake': '📣 Call it loudly!', 'b.t.catch': '🔮 Say the catch spell to put it in the Echo Ball!',
      'b.rate.0': '😅 Not good', 'b.rate.1': '🙂 OK', 'b.rate.2': '😎 Very good',
      'b.self.ult': 'First tap the right answer', 'b.self.rate': 'Say it aloud, then give yourself an honest score', 'b.self.picked': 'Right! Now say this answer aloud, then score yourself',
      'b.tip.catch': '<b>{name}</b> is very weak. Catch it now!', 'b.tip.sup': 'Say it clearly to make the support move work!', 'b.tip.hit': 'The better you say it, the more damage it does. Say it really well for a <b>power hit</b>!',
      'b.noSr': 'Speech recognition does not work here. Say it and score yourself instead',
      'b.ult.retry1': 'No match. Look at these answers and say the right one aloud (last chance, no power hit this time)', 'b.ult.retry2': 'That did not match any answer. Say it again (last chance, no power hit this time)',
      'b.retry': { one: '{n} point. Not quite. Try again (last chance{nc})', other: '{n} points. Not quite. Try again (last chance{nc})' }, 'b.retry.nc': ', no power hit this time',
      'b.rev.good': 'Very clear!', 'b.rev.hear': 'Listen to the right way to say it 👂',
      'b.faster': '<b>{name}</b> is faster and moves first!',
      'b.ca.slp': '<b>{name}</b> is fast asleep💤', 'b.ca.frz': '<b>{name}</b> is frozen and cannot move🧊', 'b.ca.woke': '<b>{name}</b> woke up!',
      'b.ca.par': '<b>{name}</b> is numb and cannot move!⚡', 'b.ca.confEnd': '<b>{name}</b> is not dizzy any more.', 'b.ca.confHit': '<b>{name}</b> is so dizzy that it hit itself!',
      'b.ca.obey': "<b>{name}</b>'s level is too high. It is not listening and just stares… (Get more badges and it will listen)",
      'b.eor.brn': '<b>{name}</b> is hurt by its burn. Ouch, hot!🔥', 'b.eor.psn': '<b>{name}</b> is hurt by the poison…☠️', 'b.got': '<b>{name}</b> {got}',
      'b.stg.maxUp': "<b>{name}</b>'s {stat} cannot go any higher.", 'b.stg.maxDown': "<b>{name}</b>'s {stat} cannot go any lower.",
      'b.stg.up2': "<b>{name}</b>'s {stat} went way up!", 'b.stg.up1': "<b>{name}</b>'s {stat} went up!", 'b.stg.down2': "<b>{name}</b>'s {stat} went way down!", 'b.stg.down1': "<b>{name}</b>'s {stat} went down!",
      'b.noEffect': 'But nothing happened…', 'b.hpFull': 'Its HP is already full.', 'b.healed': '<b>{name}</b> got its HP back!',
      'b.rule.words': '📖 Word Master rule: your small moves do ×1.5 damage', 'b.rule.listen': '👂 Listening Master rule: you have only 8 seconds to defend. Listen fast!',
      'b.rule.clear': '🗣️ Speaking Master rule: very clear speech does ×1.6 damage, OK speech only ×0.8', 'b.rule.talk': '💬 Talk Master rule: you start with 3 energy, so you can use a big move right away!',
      'b.used': '<b>{name}</b> used <b>{mv}</b>!', 'b.supFail': 'The spell was {why}, so <b>{mv}</b> failed!',
      'b.crit': 'Power hit!', 'b.fx.perfect': 'Perfect!', 'b.fx.good': 'Well said!', 'b.fx.combo': '{n} in a row', 'b.nocrit': 'no power hit', 'b.hint.s': 'Hint', 'b.opts.s': 'See answers', 'b.lbl.mem': '🔥 From memory', 'b.lbl.block': 'Blocked',
      'b.hit.critBlind': 'Perfect without looking: <b>power hit</b>! ', 'b.hit.crit': 'Perfect speaking: <b>power hit</b>! ', 'b.hit.blind': '🔥 Right without looking: ×1.5 power! ', 'b.hit.graze': 'The spell was a bit unclear. It only scratched it. ', 'b.hit.ok': 'Hit! ',
      'b.hit.weak': 'A weak spot!', 'b.hit.low': 'It did not work well.', 'b.miss': 'The spell was {why}. The attack missed!',
      'b.wk.slp': '<b>{name}</b> woke up! It can move next turn.', 'b.wk.frz': 'The ice on <b>{name}</b> melted! It can move next turn.',
      'b.wk.no.slp': '<b>{name}</b> is still asleep… {tip}', 'b.wk.no.frz': '<b>{name}</b> is still frozen… {tip}', 'b.wk.tip.clear': 'Call more clearly!', 'b.wk.tip.next': 'Try again next turn.',
      'b.foePotion': '{who} gave <b>{name}</b> a potion!',
      'b.def.msg': '<b>{name}</b> is going to use <b>{mv}</b>{zh}! Understand its spell to defend!', 'b.def.msgUlt': '<b>{name}</b> is going to use <b>{mv}</b>{zh}! <b>It is a big move!</b> Understand its spell to defend!',
      'b.def.h': '🛡️ What does its spell mean? Choose right to block it', 'b.def.hEn': '🛡️ Which spell did it say? Choose right to block it',
      'b.def.ok': '🛡️ <b>Blocked!</b> ', 'b.def.okSup': 'Its move did nothing.', 'b.def.okHit': 'Only a little damage.', 'b.def.late': '⏰ Too late! ', 'b.def.wrong': 'Not quite… ', 'b.def.ans': 'It said: <b>{ans}</b>',
      'b.hold': '💖 <b>{name}</b> thought of you and did not give up!',
      'b.lvup': '⬆️ {name} reached Lv {lv}!', 'b.learned': '✨ {name} learned {mv}!',
      'b.learn.t': '{name} can learn a new move!', 'b.learn.p': 'It already knows 4 moves. Which one should it drop for <b>{mv}</b>?', 'b.learn.no': "Don't learn it",
      'b.learn.skip': '{name} did not learn {mv}', 'b.learn.ok': 'OK, {mv} is dropped!', 'b.learn.say': 'Now teach it the new move aloud:',
      'b.learn.ai': '📶 AI scoring is not working right now. It learns the move anyway', 'b.learn.again': 'A bit more clearly. Say it once more!',
      'b.tired': '<b>{name}</b> is too tired to go on!', 'b.down': '<b>{name}</b> is too tired…',
      'b.throw': 'You threw an Echo Ball!', 'b.throw.s': 'You threw a Gold Echo Ball!', 'b.caught': '🎉 Caught! <b>{name}</b>{zh} is your new friend!',
      'b.free': 'Oh no, <b>{name}</b> broke free! ', 'b.free.say': 'Say the catch spell more clearly.', 'b.free.weak': 'Make it weaker, or make it sleep or go numb, then try again.',
      'b.win.badge': '🏅 You got the {isle} badge!', 'b.win.balls': '🔮 Echo Balls +3', 'b.win.obey': '🐾 Monsters up to Lv {n} will listen to you', 'b.win.unlock': '🏝️ New area open: {isle}',
      'b.win.coins': '💰 Coins +{n}', 'b.win.xp': '⭐ Monsters that battled got XP +{n}', 'b.win.share': ' (Team Headset: the rest of the team got half)',
      'b.win.box': 'Your team already has 6 monsters, so your new friend went to the Monster Box (swap it at a Rest Stop computer).', 'b.win.team': 'Your new friend joined your team!',
      'b.win.leader': '{who}: "You are amazing! This badge is yours!"', 'b.win.trainer': '{who}: "You are really good!"', 'b.win': 'You won!',
      'b.res.caught': 'Caught!', 'b.res.leader': 'You beat the Isle Master!', 'b.res.go': 'Keep exploring ▶', 'b.res.again': '⚔️ Battle again', 'b.res.home': 'Home',
      'b.streak': { one: '🔥 Today counts! {n} day in a row', other: '🔥 Today counts! {n} days in a row' },
      'b.lose': 'Your monsters are all too tired…', 'b.lose.t': 'Rest at a Rest Stop first',
      'b.lose.p': 'A Rest Stop brings back HP and cures status problems.<br>Tip: battle wild monsters in the grass to level up,<br>use moves that are <b>strong against</b> your opponent, or use a support move first to lower its attack.', 'b.lose.go': 'Go to the Rest Stop',
      'b.potion.hp': 'You used {item}! <b>{name}</b> got its HP back.', 'b.potion.st': 'You used {item}! <b>{name}</b> is back to normal.',
      'b.evo.t': 'Look! {name} is growing up…', 'b.evo.p': '{name} is growing!', 'b.evo.ok': 'Great!', 'b.evo.done': 'Great! <b>{from}</b> grew into <b>{to}</b>{zh}!',
      'b.egg.c': '{w}', 'b.pc.box.c': '{w} {n}', 'b.day.thanks.c': '{w}', 'b.st.retry.c': 'Try again: {w}',
      'b.nick.t.c': 'Give {name} a name!', 'b.nick.ph.c': 'Type a name (Latin letters)', 'b.nick.tip.c': 'For now names use Latin letters A–Z only, up to 10', 'b.nick.bad.c': 'For now please use Latin letters A–Z, like Kiki',
      'b.egg': 'Egg', 'b.egg.tip': 'Walk with it and it will slowly grow and hatch.',
      'b.egg.far': 'It looks like it will take a long time to hatch.', 'b.egg.mid': 'Something is moving inside!', 'b.egg.near': 'It will hatch soon! It is moving around inside.',
      'b.sum.evoLv': 'Lv {lv}: grows into {name}', 'b.sum.xp': 'XP {a} / {b}', 'b.sum.max': 'Max level', 'b.sum.hp': 'HP', 'b.sum.atk': 'ATK', 'b.sum.def': 'DEF', 'b.sum.spd': 'SPD',
      'b.sum.moves': 'Moves', 'b.sum.next': 'Can learn later: {list}', 'b.sum.evo': 'Grows: {list}',
      'b.talk.done': '💬 Talked today', 'b.talk.go': '💬 Talk to it', 'b.nick.btn': '✏️ Name it',
      'b.nick.t': 'Give {name} an English name!', 'b.nick.p': 'Pick one, or type your own.', 'b.nick.ph': 'Type an English name', 'b.nick.tip': 'English letters only, up to 10',
      'b.nick.keep': 'No change', 'b.nick.use': 'Keep the name {name}', 'b.nick.clear': 'Go back to {name}', 'b.nick.say': 'Tell it its new name aloud:', 'b.nick.back': 'Choose another name',
      'b.nick.miss': 'I missed the name. Try once more.',
      'b.nick.done': 'Its name is now {name}!', 'b.nick.orig': 'It has its old name again', 'b.nick.ai': '📶 AI scoring is not working right now. The name is saved anyway', 'b.nick.bad': 'Please use English letters, like Kiki',
      'b.score.again': { one: '{n} point. A bit more clearly!', other: '{n} points. A bit more clearly!' },
      'b.mood': ['It looks at you a little shyly.', 'It tilts its head and listens to you.', 'It happily turns around.', 'It rubs against your hand.', 'It jumps for joy!', 'It stays close to you. It loves you most!💖'],
      'b.talk.later': 'You already talked today. Come back and talk to it tomorrow.', 'b.talk.t': 'Talk to {name}', 'b.talk.p': 'Say one English sentence to it every day, and it will like you more and more. Friendship {h}', 'b.talk.no': 'Not now',
      'b.talk.close': 'A very close monster sometimes keeps going when it is about to fall, and hits a little harder.', 'b.talk.ok': '😊 OK',
      'b.day.take': 'Take back', 'b.day.good': '💞 They get along well (they share a type).', 'b.day.bad': 'They do not get along (no shared type). There will be no egg.', 'b.day.leave': 'Leave here',
      'b.day.t': '🏡 Monster Daycare', 'b.day.p': 'Leave two monsters here. They grow up with Grandpa and Grandma (1 level every 100 steps). If they share a type, you may find an egg after a while!',
      'b.day.egg': 'An egg was found!', 'b.day.egg.s': 'Your two monsters left it', 'b.day.eggTake': 'Take it', 'b.day.in': 'Staying here {n} / 2', 'b.day.none': 'No monsters are staying here yet.',
      'b.day.pick': 'Choose one from your team', 'b.day.keep': 'Keep at least one monster in your team that can battle.', 'b.day.thanks': 'Thank you!',
      'b.day.back': '🏡 {name} is back!', 'b.day.backLv': '🏡 {name} is back and reached Lv {lv}!', 'b.day.gotEgg': '🥚 You got an egg! Keep it in your team and walk, and it will hatch',
      'b.hab.weed': 'seaweed', 'b.hab.cave': 'cave', 'b.hab.grass': 'tall grass', 'b.hab.water': 'on the water / fishing',
      'b.hab.one': '<b>{name}</b> ({how})', 'b.hab.more': ' and more ({n} places)', 'b.hab.legend': 'A legendary monster. It only appears in special places.', 'b.hab.starter': 'See Professor Echo on {isle}.',
      'b.hab.from': 'Grows from <b>{from}</b>.', 'b.hab.fromAt': 'Grows from <b>{from}</b>. {base} lives in <b>{place}</b>.',
      'b.hab.sight': 'Hard to meet in the wild. It sometimes shows up in "🔎 Today\'s Sighting" on Professor Echo\'s notice board.', 'b.hab.none': 'Nobody has found it on the first-year islands yet.', 'b.hab.t': '📍 Where to find it: ',
      'b.inTeam': 'In team', 'b.tiredOut': ' · too tired', 'b.more': 'Details', 'b.lead': '⭐ Lead', 'b.setLead': 'Make lead',
      'b.team.t': 'My team {n} / {max}', 'b.team.p': 'Your lead goes first. When it is too tired, the next one comes in.',
      'b.team.box': { one: '💻 There is {n} more monster in the Monster Box. Use the computer at a Rest Stop to swap it in.', other: '💻 There are {n} more monsters in the Monster Box. Use the computer at a Rest Stop to swap them in.' },
      'b.pc.bench': 'Put in box', 'b.pc.join': 'Add to team', 'b.pc.move': 'Move to…', 'b.pc.sort': 'Sort: ', 'b.pc.lv': 'Level', 'b.pc.no': 'Number', 'b.pc.name': 'Name', 'b.pc.new': 'Newest',
      'b.pc.t': '💻 Monster Box', 'b.pc.tap': 'Tap a picture to see more.', 'b.pc.find': 'Find', 'b.pc.back': 'Boxes', 'b.pc.two': 'More than one', 'b.pc.swap': 'Who in your team will trade places?', 'b.pc.keep': 'Not now', 'b.pc.grown': '{mon} has grown!', 'b.pc.team': 'Team {n} / {max}',
      'b.pc.box': 'Box {n}', 'b.pc.empty': 'This box is empty.', 'b.pc.close': 'Turn off the computer', 'b.pc.moveT': 'Move {name} to which box?', 'b.pc.boxN': 'Box {n}',
      'b.on': 'On', 'b.off': 'Off', 'b.ride': 'Ride', 'b.bag.t': '🎒 Bag', 'b.bag.p': '💰 {n} coins · Buy items at the shop or find them on the road', 'b.bag.back': 'Back to Bag',
      'b.useOn.t': '{icon} Use {item} on which monster?', 'b.item.st': '{icon} {name} is back to normal', 'b.item.hp': '{icon} {name} got its HP back',
      'b.dex.page': 'Page {p} / {n}', 'b.dex.t': 'Monster Book {a} / {b}', 'b.dex.p': 'Catch or grow a monster to fill in its page. Monsters you have seen show as a shadow. Tap one to read about it.',
      'b.dex.extra': 'Extra', 'b.dex.caught': 'Caught', 'b.dex.seen': 'Seen', 'b.dex.none': 'Not found yet', 'b.legend': 'Legend', 'b.dex.words': 'English in its name: ', 'b.dex.lock': 'Catch it to read its full entry.', 'b.dex.back': 'Back to the Book',
      'b.balls.t': 'Echo Balls × {n}', 'b.balls.p': 'Make a wild monster weak, throw an Echo Ball and say the catch spell to catch it.<br>Each level you clear in "📚 Practice" gives 1, 3 stars give 2, and beating an Isle Master gives 3.', 'b.balls.buy': 'Buy 3 for 30 coins',
      'b.flee.wild': 'Run away?', 'b.flee.t': 'Give up this battle?', 'b.flee.p': 'You get no reward from this battle.', 'b.flee.go': 'Leave', 'b.flee.stay': 'Keep battling',
    },
  });
  // 岛主的名字：数据里只有中文名（data.js 的 boss.name），别的界面语言用字表里的英文名（别的课换成这门课名字牌的写法，T_）
  const bossName = z => { const L = !isZh() && I18N.raw('b.boss'); return L && L[z] ? T_('person', L[z]) : E.W[z].boss.name; };
  // 小岛的名字：中文界面用 data.js 的名字（和以前一样），别的语言用小镇地图的英文名（Hello Island……）
  const isleName = z => { if (isZh() || !window.EchoMaps) return E.W[z].name; const m = EchoMaps.get('t' + z); return label({ zh: E.W[z].name, en: (m && m.en) || undefined }); };
  // 「先跳过」：中文界面照旧用 game.js 的那句（phase B 以后 game.js 自己换语言）
  const skipTxt = () => (E.engDown && E.engDown() ? tx('w.skip') : isZh() ? E.SKIP_TXT || tx('b.skip') : tx('b.skipAi'));

  // ---------- 怪兽手册（数据在 dex.js：全部原创怪兽、17 种属性、招式、进化曲） ----------
  const D = window.DEX;
  const TYPES = D.TYPES;
  const SPECIES = D.byId;
  // 手册的顺序：有编号的在前（D.main，算总数），家庭版的番外（D.extra，等重画的几只）放最后、不算总数
  const ORDER = D.main.map(s => s.id).concat(D.extra.map(s => s.id));
  const COUNTED = new Set(D.main.map(s => s.id));
  const STARTERS = ['emberpup', 'bubbly', 'sprouty'];
  const MOVES = D.MOVES;
  const POWER = [1.0, 1.6, 2.6];
  const TASK = k => (I18N ? I18N.raw('b.task') || [] : [])[k] || '';   // 招式按钮上的「说单词 / 念句子 / 对话大招」
  const STRONG = {}; D.ORDER.forEach(t => { STRONG[t] = (D.CHART[t].strong || []).slice(); });
  // 属性克制：招式属性打对手（对手可能是双属性）
  const eff = (atkType, defId) => D.eff(atkType, SPECIES[defId].types);
  const effLabel = e => e > 1 ? tx('b.eff.weak') : e < .4 ? tx('b.eff.barely') : e < 1 ? tx('b.eff.low') : '';
  // ---------- 招式 ----------
  // 招式编号：攻击招式 "fire:1"（属性:小招0/中招1/大招2），辅助招式 "s:sleep"
  const SUP = {
    roar: { en: 'Big Roar', zh: '大吼', type: 'normal', fx: { foe: { atk: -1 } } },
    guard: { en: 'Iron Guard', zh: '铁甲护身', type: 'steel', fx: { self: { def: 2 } } },
    power: { en: 'Power Up', zh: '鼓足劲', type: 'fight', fx: { self: { atk: 2 } } },
    speed: { en: 'Speed Up', zh: '加速', type: 'flying', fx: { self: { spd: 2 } } },
    chill: { en: 'Cold Wind', zh: '寒风', type: 'ice', fx: { foe: { spd: -2 } } },
    spooky: { en: 'Spooky Face', zh: '鬼脸', type: 'ghost', fx: { foe: { def: -2 } } },
    sleep: { en: 'Sleepy Song', zh: '催眠曲', type: 'grass', status: 'slp' },
    poison: { en: 'Poison Mist', zh: '毒雾', type: 'poison', status: 'psn' },
    para: { en: 'Static Zap', zh: '麻痹电', type: 'spark', status: 'par' },
    burn: { en: 'Hot Breath', zh: '灼热吐息', type: 'fire', status: 'brn' },
    confuse: { en: 'Dizzy Dance', zh: '眩晕舞', type: 'psychic', status: 'conf' },
    heal: { en: 'Sweet Rest', zh: '甜蜜休息', type: 'water', heal: .45 },
  };
  // 说明（desc）按界面语言现取：字表 b.sup.<id>
  Object.keys(SUP).forEach(k => Object.defineProperty(SUP[k], 'desc', { get: () => tx('b.sup.' + k), enumerable: true }));
  const SUP_OF = { normal: 'roar', fire: 'burn', water: 'heal', grass: 'sleep', spark: 'para', ice: 'chill', fight: 'power', poison: 'poison', ground: 'guard', flying: 'speed', psychic: 'confuse', bug: 'poison', rock: 'guard', ghost: 'spooky', dragon: 'power', dark: 'spooky', steel: 'guard' };
  const STATUS = {
    brn: { zh: '烧伤', en: 'Burn', color: '#f0642f' },
    psn: { zh: '中毒', en: 'Poison', color: '#9b4dca' },
    par: { zh: '麻痹', en: 'Numb', color: '#d9a000' },
    slp: { zh: '睡眠', en: 'Sleep', color: '#5c6bc0' },
    frz: { zh: '冰冻', en: 'Frozen', color: '#4fc3e8' },
    conf: { zh: '混乱', en: 'Dizzy', color: '#ec407a' },
  };
  // 陷入这种状态时的那句话（got）按界面语言现取：字表 b.st.<状态>
  Object.keys(STATUS).forEach(k => Object.defineProperty(STATUS[k], 'got', { get: () => tx('b.st.' + k), enumerable: true }));
  function parseMove(id) {
    if (id.startsWith('s:')) { const sup = SUP[id.slice(2)]; return { id, sup, type: sup.type, tier: 1 }; }
    const [type, t] = id.split(':');
    return { id, type, tier: +t };
  }
  const mvName = mv => mv.sup ? [mv.sup.en, mv.sup.zh] : MOVES[mv.type][mv.tier];
  // 学招表：Lv1 本属性小招 + 普通小招，Lv9 辅助招式，Lv15 本属性中招，Lv21 第二属性（或普通）中招，Lv28 本属性大招……
  const learnCache = {};
  function learnset(s) {
    if (learnCache[s.id]) return learnCache[s.id];
    const t1 = s.types[0], t2 = s.types[1], alt = t1 === 'normal' ? 'fight' : 'normal';
    const L = [[1, t1 + ':0'], [1, alt + ':0'], [9, 's:' + SUP_OF[t1]], [15, t1 + ':1'], [21, (t2 || alt) + ':1'], [28, t1 + ':2']];
    if (t2 && SUP_OF[t2] !== SUP_OF[t1]) L.push([34, 's:' + SUP_OF[t2]]);
    L.push([40, t2 ? t2 + ':2' : 's:' + (SUP_OF[t1] === 'heal' ? 'guard' : 'heal')]);
    return (learnCache[s.id] = L);
  }
  // 按等级应该会的招式：学过的里面最新的 4 个
  function defaultMoves(sp, lv) { const got = learnset(SPECIES[sp]).filter(([l]) => l <= lv).map(([, id]) => id); return got.filter((id, i) => got.indexOf(id) === i).slice(-4); }
  function ensureMoves(mon) { if (mon && (!mon.moves || !mon.moves.length)) mon.moves = defaultMoves(mon.sp, mon.lv); return mon; }
  const movesOf = mon => ensureMoves(mon).moves.map(parseMove);
  // 进化：等级到了（lv）或者听了进化曲（item）
  const evoReady = mon => (SPECIES[mon.sp].evo || []).find(e => e.lv && mon.lv >= e.lv), lvEvo = mon => { const e = evoReady(mon); return e && e.to !== mon.noEvo ? e : undefined; };   // noEvo：说过「先不长大」（ride-learn.js）
  const itemEvo = (mon, item) => (SPECIES[mon.sp].evo || []).find(e => e.item === item);
  const CATCH_LINES = ['Come with me!', "Let's be friends!", 'Welcome to my team!', 'You are my new friend!'];
  const TEAM_MAX = 6;
  // 背包道具。回声球和药水沿用老存档里的 balls / potions，其余放在 bag 里
  const ITEMS = {
    ball: { zh: '回声球', en: 'Echo Ball', icon: '🔮', price: 10 },
    superball: { zh: '金回声球', en: 'Gold Echo Ball', icon: '💠', price: 25 },
    potion: { zh: '药水', en: 'Potion', icon: '🧪', price: 20, heal: 0.4 },
    superpotion: { zh: '大瓶药水', en: 'Big Potion', icon: '💊', price: 40, heal: 0.8 },
    revive: { zh: '元气果', en: 'Energy Fruit', icon: '🍑', price: 60 },
    repel: { zh: '悄悄喷雾', en: 'Quiet Spray', icon: '🧴', price: 30 },
    rope: { zh: '回程绳', en: 'Return Rope', icon: '🪢', price: 25 },
  };
  Object.assign(ITEMS, {
    antidote: { zh: '薄荷茶', en: 'Mint Tea', icon: '🍵', price: 15 },
    burnheal: { zh: '冰凉膏', en: 'Cool Gel', icon: '🧯', price: 20 },
    paraheal: { zh: '活力贴', en: 'Move Patch', icon: '🟡', price: 20 },
    awakening: { zh: '闹钟铃', en: 'Alarm Bell', icon: '🔔', price: 20 },
    iceheal: { zh: '暖暖包', en: 'Warm Pack', icon: '🔥', price: 20 },
    fullheal: { zh: '彩虹糖', en: 'Rainbow Candy', icon: '🍬', price: 50 },
    expshare: { zh: '共学耳机', en: 'Team Headset', icon: '🎧', price: 0, key: true },
    rod: { zh: '钓竿', en: 'Fishing Rod', icon: '🎣', price: 150, key: true },
    bike: { zh: '自行车', en: 'Bike', icon: '🚲', price: 300, key: true },
    dowsing: { zh: '回声探测器', en: 'Echo Finder', icon: '📟', price: 200, key: true },
  });
  Object.entries(D.STONES).forEach(([id, st]) => { ITEMS[id] = { zh: st.zh, en: st.en, icon: st.icon, price: 120, stone: true }; });
  // 回声贝：剧情里的人送的重要物品，贴在耳边能听见一种回声技能；有了它再拿够徽章，就能在野外用（id 沿用老存档的 hm_*）
  // 回声技能只有四种（2026-10-08 按评审改）：开路（1–3 级：砍小树 / 敲碎裂石 / 推大石头）、点灯、水路（1–3 级：在水上走 / 潜到海底 / 爬上瀑布）、乘风。
  // 后面几级的回声贝是给已有技能升级。名字和 world.js 的 SKILLS 一致
  // @i18n-content 回声技能的中英文名是一对数据（界面上用 EchoI18n.label 按语言取）；tools/voice/collect.js 按 [id, 中文, 英文, 图标] 这个形状找英文名，不改形状
  [['cut', '开路', 'Clear Way', '🌿'], ['flash', '点灯', 'Light Up', '💡'], ['smash', '开路 2 级', 'Clear Way 2', '🪨'], ['strength', '开路 3 级', 'Clear Way 3', '💪'],
    ['surf', '水路', 'Water Way', '🌊'], ['fly', '乘风', 'Sky Ride', '🕊️'], ['dive', '水路 2 级', 'Water Way 2', '🤿'], ['falls', '水路 3 级', 'Water Way 3', '🏞️']].forEach(([k, zh, en, icon]) => {
    ITEMS['hm_' + k] = { zh: '回声贝 · ' + zh, en: 'Echo Shell: ' + en, icon: '🐚', price: 0, skill: { zh, en, icon }, key: true, hm: true };
  });
  // @i18n-content-end
  ITEMS.ride_run = { zh: '回声贝 · 大步跑', en: 'Echo Shell: Land Ride', icon: '🐚', price: 0, key: true, ride: true };   // 教怪兽背你（ride-learn.js）；省电的 2D 画面里不出来
  ITEMS.ticket = { zh: '船票', en: 'Ferry Ticket', icon: '🎫', price: 0, key: true };
  // 道具说明（desc）按界面语言现取（world.js 的商店也读 it.desc）：进化曲一句、回声贝带技能名、其余字表 b.item.<id>
  Object.keys(ITEMS).forEach(id => { const it = ITEMS[id]; Object.defineProperty(it, 'desc', { get: () => (it.stone ? tx('b.item.stone') : it.hm ? tx('b.item.hm', { skill: label(it.skill), icon: it.skill.icon }) : tx('b.item.' + id)), enumerable: true }); });
  const BAG_ORDER = ['expshare', 'hm_cut', 'hm_flash', 'hm_smash', 'hm_strength', 'hm_surf', 'hm_fly', 'hm_dive', 'hm_falls', 'ride_run', 'ticket', 'bike', 'rod', 'dowsing','ball', 'superball', 'potion', 'superpotion', 'revive', 'antidote', 'burnheal', 'paraheal', 'awakening', 'iceheal', 'fullheal', 'repel', 'rope'].concat(Object.keys(D.STONES));
  function itemCount(id) { const m = M(); return id === 'ball' ? m.balls : id === 'potion' ? (m.potions || 0) : ((m.bag || {})[id] || 0); }
  function addItem(id, n) {
    const m = M();
    if (id === 'ball') m.balls += n;
    else if (id === 'potion') m.potions = (m.potions || 0) + n;
    else { m.bag = m.bag || {}; m.bag[id] = Math.max(0, (m.bag[id] || 0) + n); }
  }
  let FH = null; // 大地图提供的道具效果（悄悄喷雾、回程绳）

  // 能力值：手册给了体力和攻击；防御和速度按身体类型和属性推出来（同一种怪兽永远一样）
  const BODY_DEF = { golem: 1.35, shell: 1.4, quad: 1.05, dragon: 1.1, serpent: 1, blob: .95, biped: .95, bird: .8, fish: .9, bug: .85, ghost: .9, plant: 1 };
  const BODY_SPD = { bird: 1.35, fish: 1.15, bug: 1.2, serpent: 1.05, quad: 1.15, biped: 1.05, blob: .9, ghost: 1.1, dragon: 1.05, plant: .75, golem: .6, shell: .55 };
  const TYPE_DEF = { steel: .25, rock: .2, ground: .1, bug: -.05, psychic: -.1, flying: -.05 };
  const TYPE_SPD = { spark: .2, flying: .2, psychic: .1, dark: .1, fight: .05, steel: -.15, rock: -.15, ground: -.05 };
  function baseStats(s) {
    if (s._b) return s._b;
    const h = (s.sd || 0) / 1000;   // sd：每种怪兽固定的小浮动（tools/build-dex.js 生成）
    const td = s.types.reduce((a, t) => a + (TYPE_DEF[t] || 0), 0), ts = s.types.reduce((a, t) => a + (TYPE_SPD[t] || 0), 0);
    return (s._b = { hp: s.hp, atk: s.atk, def: Math.round(s.atk * (BODY_DEF[s.b] || 1) * (1 + td) * (.9 + h * .2)), spd: Math.round(s.atk * (BODY_SPD[s.b] || 1) * (1 + ts) * (1.1 - h * .2)) });
  }
  const stats = m => { const b = baseStats(SPECIES[m.sp]); return { hp: b.hp + m.lv * 6, atk: b.atk + m.lv * 2, def: b.def + m.lv * 2, spd: b.spd + m.lv * 2 }; };
  const xpNeed = lv => lv * 20;
  const zoneLv = z => 2 + z * 2;
  const uid = () => 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const newMon = (sp, lv) => ({ uid: uid(), sp, lv, xp: 0, moves: defaultMoves(sp, lv) });
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const $ = id => document.getElementById(id);
  const rnd = n => Math.floor(Math.random() * n);
  const pick = a => a[rnd(a.length)];
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  let E = null;   // game.js 提供的工具
  let B = null;   // 当前战斗
  const live = b => B === b && !b.over;
  const M = () => E.S.mon;
  // 怪兽图：3D 模型截图（cartoon.js 的 monster() 会自动用 Mon3D）
  const svg = sp => window.Cartoon ? Cartoon.monster(SPECIES[sp]) : '';
  // 属性小图标（SVG，不依赖手机的 emoji 字体）
  const TICON = {}; D.ORDER.forEach(t => { TICON[t] = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + TYPES[t].icon + '" fill="currentColor"/></svg>'; });
  const tchip = t => '<span class="tchip" style="--tc:' + TYPES[t].color + '">' + TICON[t] + hx('b.type', { t: label(TYPES[t]) }) + '</span>';
  // 颜色很浅的属性（电、飞行、普通、冰……）招式按钮上用深色字，白字看不清
  const LIGHT = {};
  D.ORDER.forEach(t => { const n = parseInt(TYPES[t].color.slice(1), 16), lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; LIGHT[t] = .2126 * lin(n >> 16) + .7152 * lin((n >> 8) & 255) + .0722 * lin(n & 255) > .32; });
  const chips = id => SPECIES[id].types.map(tchip).join('');

  // ---------- 养成：英文昵称、亲密度、稀有色、蛋 ----------
  const SHINY_RATE = 1 / 64;          // 野外遇到稀有色的机会（给孩子玩，故意定得高一点）
  // ---------- 别的课：名字按这门课的写法（台词翻译表的词，tools/course/SPEC.md §8.1；没翻的照英文）；英语课一个字不变 ----------
  // spN(种) 怪兽名的文字、spH(种) 显示用的 HTML（日语 / 中文标读音；英语课是原来的英文，没转义——和原来一样）、
  // mvN(招式名 [英, 中]) / mvH、trN(英文名) 训练师 / 角色名、zhL(带 en 和 zh 的东西) 名字后面「界面语言的名字」那一小行：
  // 英语课是中文意思（中文界面才有）；别的课中文界面是中文名，英语界面写英文原名（和这门课的写法不一样时）
  const T_ = (c, en) => (E && E.lang && E.termOf ? E.termOf(c, en) : en);
  const TH_ = (c, en) => (E && E.lang && E.termHTML ? E.termHTML(c, en) : en);
  const spN = s => T_('monster', s.en), spH = s => TH_('monster', s.en);
  const mvN = m => T_('move', m[0]), mvH = m => TH_('move', m[0]);
  const trN = n => T_('person', n);
  // 对手训练师叫什么：一般照这门课的写法（trN）；新教学的开场练三下传进来的是博士在自己语言里的名字（trainer.own），和上课时一样，不再换成这门课的写法
  const trWho = t => (t && t.own ? t.name : trN(t.name));
  const zhL = o => { if (!(E && E.lang)) return gloss(o); const g = gloss(o); return g || (isZh() || !o.en || T_(o.c || 'monster', o.en) === o.en ? null : o.en); };
  const zhOfL = o => { const g = zhL(o); return g ? tx('b.zhName', { zh: g }) : ''; };
  const nm = mon => (mon && mon.nick) || spN(SPECIES[mon.sp]);
  // 名字后面的小字：起了昵称就写原来的英文名，再加中文名（中文界面才有）；别的课写这门课里的名字
  const subName = mon => { const s = SPECIES[mon.sp]; return [mon.nick ? spN(s) : '', zhL(s) || ''].filter(Boolean).join(' · '); };
  const frOf = mon => mon.fr == null ? 70 : mon.fr;
  const hearts = mon => Math.min(5, Math.floor(frOf(mon) / 51));
  const heartsHTML = mon => '<span class="frh" title="' + hx('b.fr') + '">' +[0, 1, 2, 3, 4].map(k => k < hearts(mon) ? '♥' : '♡').join('') + '</span>';
  function befriend(mon, n) { if (mon && !mon.egg) mon.fr = Math.max(0, Math.min(255, frOf(mon) + n)); }
  // 颜色转一个角度（稀有色用）；灰白的颜色不动
  function hueShift(hex, deg) {
    if (!hex || hex[0] !== '#' || hex.length < 7) return hex;
    const n = parseInt(hex.slice(1, 7), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (d < .08) return hex;
    const sat = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
    let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h / 6 + deg / 360) % 1;
    const q = l < .5 ? l * (1 + sat) : l + sat - l * sat, pp = 2 * l - q;
    const f = t => { t = ((t % 1) + 1) % 1; return t < 1 / 6 ? pp + (q - pp) * 6 * t : t < .5 ? q : t < 2 / 3 ? pp + (q - pp) * (2 / 3 - t) * 6 : pp; };
    return '#' + [f(h + 1 / 3), f(h), f(h - 1 / 3)].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
  }
  const SHINY_SP = {};
  // ---------- 幻彩（2026-12-07，老板：「要有上瘾机制，有皮肤啥的，可以刷怪获得，也可以消费购买」） ----------
  // 怪兽的颜色皮肤：id → 名字、稀有度（1 常见 / 2 少见 / 3 稀有）、金币价、双色调（暗部色、亮部色、盖多少）。
  // 一家（进化链第一阶）买到 / 掉到一套，这一家的每一只、每一阶都能换上；只是颜色，不影响战斗
  const SKINS = {
    jade:     { zh: '翡翠', en: 'Jade',     rare: 1, price: 300,  dark: '#0b4f43', mid: '#2fbf8f', light: '#d9fff0', amt: 0.86, gamma: 1.5 },
    sakura:   { zh: '樱粉', en: 'Sakura',   rare: 1, price: 300,  dark: '#7a2450', mid: '#ff8fbf', light: '#fff0f6', amt: 0.86, gamma: 1.5 },
    frost:    { zh: '霜银', en: 'Frost',    rare: 1, price: 300,  dark: '#2f4a66', mid: '#9fc6e8', light: '#f6fbff', amt: 0.86, gamma: 1.5 },
    crimson:  { zh: '绯红', en: 'Crimson',  rare: 2, price: 600,  dark: '#4d0a14', mid: '#e23a3a', light: '#ffd2c2', amt: 0.88, gamma: 1.5 },
    midnight: { zh: '暗夜', en: 'Midnight', rare: 2, price: 600,  dark: '#070b24', mid: '#3b4fd1', light: '#c9d2ff', amt: 0.90, gamma: 1.5 },
    gold:     { zh: '金辉', en: 'Gold',     rare: 3, price: 1200, dark: '#6b3d00', mid: '#f5b821', light: '#fff7cf', amt: 0.90, gamma: 1.5 },
  };
  const SKIN_IDS = Object.keys(SKINS);
  const SKIN_SP = {};
  // 颜色换算交给 monster3d.js 的 skinHex（着色器、图标用的是同一条公式）；没有它就不换
  const duo = (hex, k) => (window.Mon3D && Mon3D.skinHex ? Mon3D.skinHex(hex, k) : hex);
  // 画这只怪兽用的手册数据：穿着幻彩的换成双色调（幻彩盖过稀有色）；稀有色的换一套颜色
  function spOf(mon) {
    const sp = SPECIES[mon.sp];
    const sk = mon.skin && SKINS[mon.skin];
    if (sk) {
      const key = sp.id + '~' + mon.skin;
      return SKIN_SP[key] || (SKIN_SP[key] = Object.assign({}, sp, { id: key, skin: { id: mon.skin, dark: sk.dark, mid: sk.mid, light: sk.light, amt: sk.amt, gamma: sk.gamma }, c: duo(sp.c, sk), a: duo(sp.a, sk) }));
    }
    if (!mon.shiny) return sp;
    return SHINY_SP[sp.id] || (SHINY_SP[sp.id] = Object.assign({}, sp, { id: sp.id + '_shiny', c: hueShift(sp.c, 150), a: hueShift(sp.a, 150), shiny: true }));
  }
  const EGG_SVG = '<svg class="mon-svg" viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="32" cy="58" rx="16" ry="4" fill="rgba(0,0,0,.18)"/><path d="M32 6C20 6 12 26 12 38a20 20 0 0 0 40 0C52 26 44 6 32 6z" fill="#fffbef" stroke="#2b2b3a" stroke-width="3"/><circle cx="24" cy="30" r="4" fill="#9ccc65"/><circle cx="38" cy="22" r="3" fill="#ffb74d"/><circle cx="40" cy="42" r="5" fill="#64b5f6"/><circle cx="26" cy="46" r="3" fill="#f48fb1"/></svg>';
  const svgMon = mon => mon.egg ? EGG_SVG : window.Cartoon ? Cartoon.monster(spOf(mon)) : '';
  // 从哪一只进化来的：一直往回找到第一阶段
  const baseOf = id => { let x = SPECIES[id]; while (x.from && SPECIES[x.from]) x = SPECIES[x.from]; return x.id; };
  let B3 = null;   // 3D 战斗画面（battle3d.js）
  let RO = null;   // 盯着战场大小的 ResizeObserver
  // 会动的 3D 模型（assets/mon3d）：出场前先下载，最多等 2.5 秒，没下完就先用程序拼的模型
  const prep = sps => window.Mon3D && Mon3D.preload ? Promise.race([Mon3D.preload(sps).catch(() => {}), sleep(2500)]) : Promise.resolve();
  const teamSps = () => M().team.map(byUid).filter(m => m && !m.egg).map(spOf);
  // 第一次开打之前先悄悄打一场看不见的（battle3d.js 的 warmUp）：H 是大地图给的假场地
  function warmBattle(H) {
    if (B || B3 || !H || !window.Battle3D || !Battle3D.warmUp) return null;
    const sps = teamSps(); if (!sps.length) return null;   // 还没有伙伴（刚开场）：过一会儿再来
    const tier = window.EchoWorld && EchoWorld.gfxTier ? EchoWorld.gfxTier() : 'mid';
    const w = Battle3D.warmUp(H, { quality: tier, shadows: tier !== 'low', dpr: tier === 'high' ? 2 : 1.5, look: heroLook(), sps: [sps[0], sps[1] || sps[0]], sfx: () => E.S.settings.sfx !== false });
    if (w) setTimeout(warmText, 700);
    return w;
  }
  // 对战要用的字先排一遍。同样的面板，第一次弹出来排版要几十毫秒（系统现找这些字号的中文、日文、小图标），第二次只要几毫秒——
  // 以前这笔钱花在「招式面板弹出来」「点开一道题」的那一下，画面会顿一顿。趁还在大地图上，分几小步、藏着排好就拆掉（同一下里放进去、量一次、拿走，不会画出来）。
  // 每种界面语言 + 课程 + 横竖屏只做一回。只拿现成课文排版，真的抽题会动复习队列。
  const TEXTED = new Set(), TEXTLOG = [], WARMSTEPS = [];   // TEXTLOG：每一步花了几毫秒、哪一步没成（测试用，MonsterGame._warmText）
  function warmText() {
    const el = $('battle'), key = [document.documentElement.lang, E.lang || 'en', LANDQ.matches].join(); if (!el || TEXTED.has(key)) return;
    TEXTED.add(key);
    const free = () => !B && E.RT.scr === 'world' && !document.hidden, team = teamSps().slice(0, 3).map(x => x.id), got = { word: null, sent: null };
    const mvs = team.length ? movesOf({ sp: team[0], lv: 60 }) : [], mv0 = mvs[0] ? mvName(mvs[0]) : ['', ''], z = Math.max(0, parseInt(String((E.S.world || {}).map || '').slice(1), 10) || 0);
    const rb = t => (E.lang ? E.ruby(t) : E.esc(t)), mean = it => (it && it[3] && it[3].m) || (it && it[1]) || '';
    const draw = (h, look, cls, kind) => {   // 放进去、量、拿走
      const d = document.createElement('div'), was = el.hidden, st = el.style.cssText, dp = el.dataset.p; d.setAttribute('aria-hidden', 'true'); d.innerHTML = h;
      el.style.cssText = st + ';display:block;visibility:hidden;position:fixed;inset:0;pointer-events:none'; el.hidden = false; if (cls) el.classList.add(cls); if (kind) el.dataset.p = kind; el.appendChild(d);
      try { void d.offsetHeight; return look && look(); } finally { d.remove(); if (cls) el.classList.remove(cls); if (kind) { if (dp === undefined) delete el.dataset.p; else el.dataset.p = dp; } el.hidden = was; el.style.cssText = st; }
    };
    const ctl = '<div class="task-foot"><div class="t-ctl">' + capBtn('back', '', UICO.back, hx('b.back.move')) + '<button class="spk">' + E.SPK + '</button>' + capBtn('hint', '', '\u{1F4A1}', hx('b.hint.s') + '<small>' + hx('b.nocrit') + '</small>') + '</div><div class="mic-hint">' + hx('b.g.fb.foot') + '</div></div>';
    const steps = [
      () => { const d = E.W[z] || E.W[0]; got.word = d?.words?.[0]; got.sent = d?.sents?.[0]; },
      // 长名字和招式放不下时会缩字，另一份顺带排一次最小字号（见 fitPlates 和出招面板）。
      ...['me', 'foe'].map((c, i) => f => draw('<div class="b-hud"><div class="hpcard ' + c + '"><div class="hp-in"><div class="hp-top"><b' + (i ? ' style="font-size:10.5px"' : '') + '>' + spH(SPECIES[team[i] || team[0]]) + '</b><span class="hp-lv"><small>Lv</small>1234567890</span></div><div class="hp-foot"><div class="chips">' + chips(team[i] || team[0]) + '</div><span class="hp-n">1234567890 / 110</span></div></div></div></div>', f)),
      f => draw('<div class="p-top"><div class="th-title"><b>' + hx('b.title.wild') + '</b></div></div><div class="b-msg"><span class="bm">' + hx('b.menu.say', { name: spN(SPECIES[team[0]]), lang: tx('pk.name.' + (E.lang || 'en')) }) + '<br>' + hx('b.def.ok') + hx('b.def.okHit') + '</span></div>', f),
      ...[0, 2].filter(o => mvs[o]).map(o => f => draw('<div class="b-panel"><div class="moves">' + mvs.slice(o, o + 2).map((mv, i) => { const nm = mvName(mv); return '<button class="move' + (mv.tier === 2 ? ' ult lock' : '') + '"><span class="mv-tx"><span class="mv-top"><b' + (i === 1 ? ' style="font-size:11px"' : '') + '>' + (E.lang ? mvH(nm) : nm[0]) + '</b></span><small>' + E.esc((zhL({ zh: nm[1], en: nm[0], c: 'move' }) || '') + ' \u00b7 ' + (mv.sup ? mv.sup.desc : label(TYPES[mv.type]))) + '</small><small class="mv-do">' + (mv.tier === 2 ? '<span>' + hx('b.mv.lock') + '</span>' : doHTML(TASK(mv.sup ? 1 : mv.tier))) + '</small></span><em class="mv-eff up">' + hx(i % 2 ? 'b.mv.low' : 'b.mv.strong') + '</em></button>'; }).join('') + '</div></div>', f)),
      f => draw('<div class="b-panel"><div class="b-items">' + ['b.catch', 'b.switch', 'b.bag'].map(k => '<button class="bi"><span>' + noEmo(hx(k)) + '<small>' + hx('b.catch.weak') + '</small></span></button>').join('') + '</div></div>', f),
      ...['word', 'sent'].map(k => f => { const it = got[k], t = it ? it[0] : 'Hello'; return draw('<div class="b-panel"><div class="task t-' + k + ' cols"><div class="task-h">' + (E.teach ? E.esc(E.teach.t('br.t.say', { mv: E.lang ? mvN(mv0) : mv0[0] })) : hx('b.t.word', { mv: mvN(mv0) })) + '</div><div class="t-main"><div class="say-emoji">\u{1F34E}</div><div class="say-text">' + rb(t) + '</div><div class="say-text mask">' + E.esc(E.cueText ? E.cueText(t, 1) : t) + '</div><div class="say-zh">' + E.esc(mean(it)) + '</div></div>' + ctl + '</div></div>', f, '', 'task'); }),
      // 防守：对手说它要出什么招、「它念的咒语是什么意思」、三个选项（2026-12-26 在 iPhone 模拟器上量：开打以后只剩这一块没排过，第一次出来要顿 0.24–0.34 秒）
      f => draw('<div class="b-panel"><div class="task def"><div class="b-timer"><i></i></div><div class="task-h"><button class="spk mini">' + E.SPK + '</button><span>' + hx(gloss({ zh: '-' }) == null ? 'b.def.hEn' : 'b.def.h') + '</span></div><div class="t-main"><div class="def-word"><div class="say-text">' + rb(got.word ? got.word[0] : 'Hello') + '</div></div></div></div></div>', f, '', 'def'),
      ...['word', 'sent'].map(k => f => { const it = got[k], t = it ? it[0] : 'Hello', m = mean(it); return draw('<div class="b-panel"><div class="task def' + (k === 'word' ? ' d-word' : '') + '"><div class="t-main"><div class="opts' + (k === 'word' ? '' : ' list') + '">' + [m || t, t].map(x => '<button class="opt"><span class="o-e">\u{1F34E}</span><span class="o-t">' + (E.lang && x === t ? E.ruby(x) : E.esc(x)) + '</span></button>').join('') + '</div></div></div></div>', f, '', 'def'); }),
      f => draw('<div class="b-panel"><div class="task t-listen cols"><div class="task-h">' + (E.teach ? E.esc(E.teach.t('br.l', { mv: E.lang ? mvN(mv0) : mv0[0] })) : hx('b.pick.byEar')) + '</div><div class="t-main"><div class="opts list b-listen">' + ['word', 'sent'].map(k => '<button class="opt"><span class="o-e">\u{1F34E}</span><span class="o-t">' + E.esc(mean(got[k])) + '</span></button><button class="opt en"><span class="o-t">' + rb(got[k] ? got[k][0] : 'Hello') + '</span></button>').join('') + '</div></div>' + ctl + '</div></div>', f),
      f => draw('<div class="b-msg"><span class="bm">' + hx('b.go', { name: spN(SPECIES[team[0]]) }) + hx('b.def.ok') + hx('b.def.okHit') + '<b>' + E.esc(mv0[0]) + '</b></span></div>', f, 'b-away'),   // 出招时面板收走，说明条的字大一号
      // 跳出来的数字和牌子、「说得好」、招式横幅、近景字条
      f => draw('<div class="arena">' + ['', ' crit', ' weak', ' block', ' low'].map(c => '<span class="b-pop dmg' + c + ' num"><u>-1234567890</u></span>').join('') + ['b.crit', 'b.eff.weak', 'b.lbl.block', 'b.lbl.mem'].map((k, n) => '<span class="b-pop ' + ['crit', 'weak', 'block', 'mem'][n] + ' tag lbl"><u>' + hx(k) + '</u></span>').join('') +
        '<div class="b3d-ban"><b>' + E.esc(mv0[0]) + '</b><small>' + E.esc(mvN(mv0)) + '</small></div><div class="b3d-cut"><div class="bc-band"><div class="bc-name"><b>' + E.esc(mv0[0]) + '</b><small>' + E.esc(mvN(mv0)) + '</small></div></div></div></div>' +
        ['perfect', 'good'].map(k => '<div class="b-shout ' + k + '"><b>' + hx('b.fx.' + k) + '</b><em>' + hx('b.fx.combo', { n: 2 }) + '</em></div>').join(''), f),
      // 自己打分的三个按钮、一句话逐字亮、收场
      f => draw('<div class="b-panel"><div class="task t-sent cols"><div class="t-main"><div class="say-text">' + E.wordsHTML(got.sent ? got.sent[0] : 'Hello') + '</div></div><div class="rate"><button class="btn coral">' + hx('b.rate.0') + '</button><button class="btn sun">' + hx('b.rate.1') + '</button><button class="btn leaf">' + hx('b.rate.2') + '</button></div></div>' +
        '<div class="b-result r-win"><div class="res-top"><b>' + hx('b.win') + '</b></div><div class="res-mid"><ul class="res-rows"><li><span>1234567890</span></li></ul><div class="res-exps"><div class="res-exp"><div><span>' + spH(SPECIES[team[0]]) + ' <small>Lv 1234567890</small></span></div></div></div></div></div></div>', f),
    ];
    WARMSTEPS.splice(0, WARMSTEPS.length, ...steps); let i = 0, wait = 0;
    const next = () => {
      if (i >= steps.length) return;
      if (!free()) { if (++wait > 40) return; setTimeout(next, 1500); return; }   // 开打了、切出去了：等回到大地图再接着
      const t0 = performance.now(); let err = '';
      try { steps[i++](); } catch (e) { err = e.message || 'err'; }   // 没排成也能打，只是第一次弹出来慢一点
      TEXTLOG.push([i - 1, Math.round(performance.now() - t0), err]);
      setTimeout(next, 140);
    };
    next();
  }
  function preloadTeam() { if (window.Mon3D && Mon3D.preload) Mon3D.preload(teamSps()); }
  // 3D 战斗里换上刚下载好的模型（出场前调用，这时候怪兽还藏着）。
  // B.rig3[side]：true 放的是会动的模型；false 放的是程序拼的 / 纸片；没有 = 开战时模型还在下载，先没放（见 renderBattle），这里补上
  function upgrade3D() {
    if (!B3 || !B || !window.Mon3D || !Mon3D.isLoaded) return;
    B.rig3 = B.rig3 || {};
    [['me', me()], ['foe', foe()]].forEach(([side, mon]) => {
      const sp = spOf(mon);
      if (B.rig3[side] === undefined || (!B.rig3[side] && Mon3D.hasModel(sp) && Mon3D.isLoaded(sp))) { B3.setMon(side, sp, true); B.rig3[side] = !!Mon3D.isLoaded(sp); }
    });
  }
  // 2D 画面的背景：这座岛的远景画（和 3D 的老布景是同一张）+ 往下铺到底的地面；没有画的（海底、自己写颜色的）只有天和地。
  // 地平线在哪（--hz）由 frameSync() 按露出来的那一块算，面板收走时跟着往下走
  function arenaBG() {
    const t = B.theme || {}, g = t.ground || '#b5e399';
    return '<div class="arena-bg" aria-hidden="true" style="--s1:' + (t.sky1 || '#9ed8ff') + ';--s2:' + (t.sky2 || '#f3fbff') + ';--gd:' + g + ';--hl:' + (t.hill || g) + ';--fl:' + (t.bdFloor || .66) + '">' +
      (t.backdrop ? '<div class="a2-pic" style="background-image:url(' + (window.ECHO_BASE || '') + t.backdrop + ')"></div>' : '<div class="a2-hill"></div>') + '<div class="a2-gnd"></div></div>';
  }
  // 命中特效：火花 / 泡泡 / 叶子 / 闪电
  function burst(id, type, big) {
    if (E.reduced) return;
    const arena = $('b-arena'); if (!arena || !$(id)) return;
    const [x, y] = center(id), n = big ? 18 : 12;
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i');
      p.className = 'fx fx-' + type;
      const a = Math.random() * Math.PI * 2, d = 28 + Math.random() * (big ? 70 : 50);
      p.style.left = x + 'px'; p.style.top = y + 'px';
      p.style.setProperty('--dx', (Math.cos(a) * d).toFixed(1) + 'px');
      p.style.setProperty('--dy', (Math.sin(a) * d - (type === 'fire' ? 26 : type === 'water' ? 14 : 0)).toFixed(1) + 'px');
      p.style.setProperty('--r', Math.round(Math.random() * 540) + 'deg');
      p.style.animationDelay = Math.round(Math.random() * 90) + 'ms';
      arena.appendChild(p);
      setTimeout(() => p.remove(), 1000);
    }
    if (type === 'spark' || big) { const f = document.createElement('i'); f.className = 'fx-flash'; arena.appendChild(f); setTimeout(() => f.remove(), 420); }
  }
  const byUid = u => M().box.find(m => m.uid === u);
  const lead = () => M().team.map(byUid).find(m => m && !m.egg) || M().box.find(m => !m.egg);
  // 手册里点亮了几种：只数有编号的（番外不算）
  const caughtN = () => ORDER.filter(id => COUNTED.has(id) && M().dex[id] === 'caught').length;

  // ---------- 幻彩：拥有、掉落、购买 ----------
  const skinName = id => (SKINS[id] ? label(SKINS[id]) : '');
  const famOf = sp => baseOf(typeof sp === 'string' ? sp : sp.sp);   // 一家：进化链第一阶的 id（进化不换家，穿着的幻彩跟着走）
  const skinsOf = fam => { const m = M(); return (m.skins && m.skins[fam]) || []; };
  function giveSkin(fam, id) { const m = M(); m.skins = m.skins || {}; const a = m.skins[fam] = m.skins[fam] || []; if (!a.includes(id)) a.push(id); }
  // 抽一套这一家还没有的幻彩：先掷稀有度（常见 70 / 少见 25 / 稀有 5），那一档没有了就在没有的里面随便挑；六套都有了返回 null。
  // 测试钩子 window.__skinPick：指定一套（这一家没有才算数）
  function pickSkin(fam) {
    const own = skinsOf(fam), left = SKIN_IDS.filter(id => !own.includes(id));
    if (!left.length) return null;
    if (window.__skinPick && left.includes(window.__skinPick)) return window.__skinPick;
    const r = Math.random(), rare = r < .70 ? 1 : r < .95 ? 2 : 3;
    const pool = left.filter(id => SKINS[id].rare === rare);
    return pick(pool.length ? pool : left);
  }
  // 掉落的机会：12% + 4% × 连着没掉的场数，连着 10 场没掉就一定掉；掉了从头数。测试钩子 window.__skinRoll（[0,1) 的数）代替掷骰子
  // 自动化测试的浏览器里（navigator.webdriver）没给 __skinRoll 就不掉、也不数场数：别的测试打赢野生怪兽以后不该多出一个挡路的窗口
  function skinDropCheck() {
    const m = M(), dry = m.skinDry | 0;
    const hook = typeof window.__skinRoll === 'number' && window.__skinRoll >= 0 && window.__skinRoll < 1;
    if (!hook && typeof navigator !== 'undefined' && navigator.webdriver) return false;
    const roll = hook ? window.__skinRoll : Math.random();
    if (dry >= 10 || roll < .12 + .04 * dry) { m.skinDry = 0; return true; }
    m.skinDry = dry + 1;
    return false;
  }
  // 打赢野生怪兽以后：这一家掉不掉幻彩。掉了就排进「战斗以后的窗口」队列；这一家六套都有了，改送 50 金币
  function skinDrop(f, uid) {
    if (!f || !SPECIES[f.sp] || !skinDropCheck()) return;
    const fam = famOf(f.sp), id = pickSkin(fam), m = M();
    if (!id) { E.S.coins += 50; E.renderTop && E.renderTop(); setTimeout(() => E.toast(tx('b.sk.full', { fam: spN(SPECIES[fam]), n: 50 }), 'gold'), 900); return; }
    giveSkin(fam, id);
    (m.pendingSkin = m.pendingSkin || []).push({ fam, sp: f.sp, skin: id, u: uid || null });
  }
  // 这一家现在有的怪兽（队伍里的先，再箱子里的；蛋不算）。prefer：优先给这一只
  const famMons = (fam, prefer) => {
    const m = M(), all = m.team.map(byUid).concat(m.box).filter((x, i, a) => x && !x.egg && SPECIES[x.sp] && famOf(x) === fam && a.indexOf(x) === i);
    const p = prefer && all.find(x => x.uid === prefer);
    return p ? [p].concat(all.filter(x => x !== p)) : all;
  };
  let skinCtx = null;
  // 掉落（或领奖）的庆祝窗口：画着穿上新颜色的样子；q 表示是排队来的（收下以后从队列里拿掉）
  function skinModal(it, q) {
    const sk = SKINS[it.skin]; if (!sk) { if (q) M().pendingSkin.shift(); return false; }
    const mons = famMons(it.fam, it.u);
    skinCtx = { it, q: !!q, u: mons[0] ? mons[0].uid : null };
    const famN = spN(SPECIES[it.fam]);
    E.openModal('<div class="sk-drop"><div class="sk-pic">' + svgMon({ sp: it.sp, skin: it.skin }) + '</div><h2>' + (it.coins ? hx('b.md.reward.t') : hx('b.sk.drop.t')) + '</h2>' +
      '<p class="sk-name"><b>' + E.esc(skinName(it.skin)) + '</b> <span class="sk-rare">' + E.esc(rareName(sk.rare)) + '</span></p>' +
      '<p>' + hx('b.sk.drop.p', { fam: famN, name: skinName(it.skin) }) + (it.coins ? '<br>' + hx('b.md.reward.coins', { n: it.coins }) : '') + '</p>' +
      (mons[0] ? '<button class="btn sun wide" data-act="mSkinWear" data-focus>' + hx('b.sk.drop.wear') + '</button>' : '') +
      '<button class="btn ' + (mons[0] ? 'ghost' : 'sun') + ' wide" data-act="mSkinOk"' + (mons[0] ? '' : ' data-focus') + '>' + hx('b.sk.drop.keep') + '</button></div>', { locked: true });
    E.jingle('win', E.SFX.win); if (E.confetti) E.confetti(120);
    return true;
  }
  const rareName = r => ((I18N && I18N.raw('b.sk.rare')) || [])[r - 1] || '';
  function skinNext() {
    const q = M().pendingSkin || [];
    if (!q.length || B || !$('modal').hidden) return false;
    if (!skinModal(q[0], true)) return skinNext();
    return true;
  }
  function skinClose(wear) {
    const c = skinCtx; skinCtx = null;
    if (c && c.q) { const q = M().pendingSkin || []; if (q[0] === c.it || q.includes(c.it)) q.splice(q.indexOf(c.it), 1); else q.shift(); }
    const mon = c && wear && c.u && byUid(c.u);
    if (mon) { mon.skin = c.it.skin; E.SFX.win(); E.toast(tx('b.sk.worn.toast', { name: nm(mon), skin: skinName(c.it.skin) }), 'gold'); }
    E.save(); E.closeModal(); E.renderHome && E.renderHome();
    setTimeout(afterBattleQueue, 300);
  }
  // 穿上 / 脱下（skin 为空 = 原色）；穿的必须是这一家有的
  function wearSkin(mon, skin) {
    if (!mon || mon.egg) return false;
    if (skin && !skinsOf(famOf(mon)).includes(skin)) return false;
    if (skin) mon.skin = skin; else delete mon.skin;
    E.save(); E.SFX.tap();
    return true;
  }
  function buySkin(mon, skin) {
    const sk = SKINS[skin]; if (!mon || !sk || skinsOf(famOf(mon)).includes(skin)) return false;
    if (E.S.coins < sk.price) { E.toast(tx('b.sk.need', { n: sk.price - E.S.coins })); return false; }
    E.S.coins -= sk.price; giveSkin(famOf(mon), skin); mon.skin = skin;
    E.save(); E.SFX.coin(); E.renderTop && E.renderTop();
    E.toast(tx('b.sk.bought', { skin: skinName(skin) }), 'gold');
    return true;
  }

  // ---------- 这里的怪兽（怪兽册）：一片地方（岛 z + 栖息地）遇得到的怪兽收服了几种 ----------
  const lineIds = id => { const out = [id]; ((SPECIES[id] && SPECIES[id].evo) || []).forEach(e => { if (SPECIES[e.to]) lineIds(e.to).forEach(x => out.push(x)); }); return out; };
  // 一种怪兽的状态：它自己或者它后面的哪一阶收服了 = caught；见过（同上）= seen；没见过 = none
  function areaState(id) {
    const dex = M().dex || {}; let st = 'none';
    for (const x of lineIds(id)) { if (dex[x] === 'caught') return 'caught'; if (dex[x]) st = 'seen'; }
    return st;
  }
  const mdKey = (z, hab) => 'md:' + z + ':' + hab;
  const mdClaimed = (z, hab) => !!(E.S.world && E.S.world.flags && E.S.world.flags[mdKey(z, hab)]);
  // habs：这张图有的栖息地（world.js 的 areaHabs 说了算）；返回每片的名单和进度，总数里同一种只算一次
  function areaDex(z, habs) {
    const seen = new Set(), got = new Set();
    const sections = habs.map(hab => {
      const list = wildTable(z, hab).map(s => ({ id: s.id, st: areaState(s.id) }));
      list.forEach(x => { seen.add(x.id); if (x.st === 'caught') got.add(x.id); });
      const n = list.filter(x => x.st === 'caught').length;
      return { hab, list, n, total: list.length, done: n === list.length && list.length > 0, claimed: mdClaimed(z, hab) };
    });
    return { sections, n: got.size, total: seen.size };
  }
  // 领取一片收齐的奖励：120 金币 + 一套幻彩（这一片里随便一种的那一家，照常掷稀有度）；一片只领一次。返回 null = 不能领
  function claimArea(z, hab) {
    const tb = wildTable(z, hab), w = E.S.world;
    if (!tb.length || !w || mdClaimed(z, hab) || !tb.every(s => areaState(s.id) === 'caught')) return null;
    (w.flags = w.flags || {})[mdKey(z, hab)] = 1;
    E.S.coins += 120;
    const sp = pick(tb), fam = famOf(sp.id), id = pickSkin(fam);
    const res = { coins: 120, fam, sp: sp.id, skin: id };
    if (id) giveSkin(fam, id); else { E.S.coins += 50; res.coins2 = 50; }
    E.save(); E.renderTop && E.renderTop();
    if (id) skinModal({ fam, sp: sp.id, skin: id, coins: 120 }, false);
    else E.toast(tx('b.sk.full', { fam: spN(SPECIES[fam]), n: 50 }), 'gold');
    return res;
  }

  // ---------- 基地（首页“怪兽冒险”标签） ----------
  // 首页「冒险」那一栏：top 放在最上面（每日任务卡片上面）的「继续冒险」和它下面那行 📍——2026-11-23 老板：「挪」（竖屏要往下滑才看得到这个主按钮；
  // 学习锁锁着时是两个小任务 + 锁着的按钮）；body 是怪兽卡片和别的。homeHTML() 照旧给拼在一起的（别处用）
  function homeHTML() { const p = homeParts(); return p.top + p.body; }
  function homeParts() {
    const m = M(), esc = E.esc, L = lead();
    if (!L) {
      return { top: '', body: '<section class="mon-card starter-pick new-game"><div class="ng-mons">' + STARTERS.map(id => '<span class="st-svg">' + svg(id) + '</span>').join('') + '</div>' +
        '<h2>' + hx('b.home.new.t') + '</h2><p>' + hx('b.home.new.p') + '</p>' +
        '<button class="btn sun wide world-go" data-act="wEnter">' + hx('b.home.start') + '</button></section>' };
    }
    const s = SPECIES[L.sp], st = stats(L);
    // 学习锁：锁着时两个小任务和锁着的按钮放在最上面，一眼就看到；开了「继续冒险」也在最上面（top），做完的学习锁卡片在怪兽卡片下面
    const g = E.gate ? E.gate() : { open: true }, lock = E.gateCard ? E.gateCard() : '';
    const lockedBtn = '<button class="btn wide world-go locked" data-act="wEnter">🔒 ' + (g.back ? hx('b.home.clock') : hx('b.home.steps', { n: g.steps || 1 })) + '</button>';
    // 现在该去哪、做什么（评估第 14 条）：冒险按钮下面一行小字
    const ws = E.S.world || {}, EW = window.EchoWorld, safe = f => { try { return f(); } catch (e) { return null; } };
    const obj = ws.started && EW && EW.objective ? safe(() => EW.objective()) : null;
    const objText = obj && (obj.text || obj.zh);   // story.js 的 objective()：text 是界面语言的那句（老的 zh 字段也是同一句）
    // 要先学课本（挑战馆的门槛）时，后面跟一个「去闯关练习：七下 Unit 1 ›」，点了直接打开那个单元（world.js 的 wGoalHome → game.js goUnit）
    const goU = obj && obj.go === 'unit' && (E.WX || [])[obj.wi], goLab = goU ? (goU.bshort ? goU.bshort + ' ' : '') + (E.unitNo ? E.unitNo(goU.n) : 'Unit ' + goU.n) : '';   // 单元号：别的课按界面语言
    const objLine = objText ? '<p class="tip obj" style="margin-top:-4px">📍 ' + esc(objText) + (goLab && window.EchoI18n ? ' <button class="link obj-go" data-act="wGoalHome" data-w="' + obj.wi + '">' + EchoI18n.h('w.goal.go.home', { u: goLab }) + '</button>' : '') +
      (obj.go === 'teach' && E.teach ? ' <button class="link obj-go" data-act="wGoalHome" data-l="' + esc(obj.lesson || '') + '">' + esc(E.teach.goText()) + ' ›</button>' : '') + '</p>' : '';   // 新教学：去上那一节
    const place0 = EW && EW.placeLabel ? EW.placeLabel() : null;
    const top = g.open ? '<button class="btn sun wide world-go" data-act="wEnter">🗺️ ' + (ws.started ? hx('b.home.continue') + (place0 ? ' · ' + place0.name : '') : hx('b.home.go')) + '</button>' + objLine
      : lock + lockedBtn + objLine;
    let h = '';
    h += '<section class="mon-card lead" style="--tc:' + TYPES[s.type].color + '"><div class="lead-mon">' + svgMon(L) + '</div><div class="lead-info">' +
      '<div class="lead-name"><b>' + (L.shiny ? '✨' : '') + E.esc(nm(L)) + '</b><span>' + subName(L) + '</span> ' + heartsHTML(L) + '</div>' +
      '<div class="chips">' + chips(L.sp) + '<span class="lvchip">Lv ' + L.lv + '</span></div>' +
      '<div class="xpbar"><i style="width:' + (L.xp / xpNeed(L.lv) * 100) + '%"></i></div>' +
      '<small>' + hx('b.home.stats', { hp: st.hp, atk: st.atk }) + ((s.evo || []).find(e => e.lv) ? hx('b.home.evo', { lv: s.evo.find(e => e.lv).lv }) : '') + '</small></div>' +
      '<div class="lead-btns"><button class="btn small ghost" data-act="mTeam">' + hx('b.home.mons', { n: m.box.length }) + '</button><button class="btn small ghost" data-act="mDex">' + hx('b.home.dex', { a: caughtN(), b: D.total }) + '</button><button class="btn small sun" data-act="mBalls">' + hx('b.home.balls', { n: m.balls }) + '</button></div></section>';
    if (g.open) h += lock;   // 学习锁开了：做完的那张卡片留在怪兽卡片下面（按钮已经在最上面）
    // 下一枚徽章要先打败哪个课本单元的 BOSS（评估第 10 条：挑战馆跟着课本进度开）
    const gn = ws.started && EW && EW.nextGymNeed ? safe(() => EW.nextGymNeed()) : null;
    if (gn && !gn.ok && gn.unitLabel) {
      h += '<section class="mon-card gym-need"><h3>' + hx('b.gym.t', { isle: gn.island }) + '</h3><p>' + hx('b.gym.p', { leader: gn.leader, unit: gn.unitLabel, done: gn.done, need: gn.need }) + '</p>' +
        '<button class="btn small" data-act="tab" data-t="quiz" style="margin-top:8px">' + hx('b.gym.go') + '</button></section>';
    }
    // 今日目击（sighting.js）：博士的告示板每天一条英文线索，读懂了去对的地方才遇得到稀有怪兽；收服了就收成一行
    if (ws.started && window.EchoSight && !E.lang) h += safe(() => EchoSight.homeCard()) || '';   // 今日目击：别的语言的课先不出
    // 传说的线索：四只神兽是学习的里程碑
    const clues = ws.started && EW && EW.legendClues ? safe(() => EW.legendClues()) || [] : [];
    if (clues.length) {
      h += '<section class="mon-card legends"><h3>' + hx('b.leg.t') + '</h3><ul style="list-style:none;padding:0;margin:6px 0 0;display:grid;gap:4px;font-size:14px">' + clues.map(c =>
        '<li>' + (c.caught ? '✅' : c.icon) + ' ' + hx('b.leg.name', { name: label({ zh: c.zh, en: c.en }) }) + (c.caught ? hx('b.leg.caught') : hx('b.leg.task', { task: c.task, have: c.have, need: c.need }) + (c.done ? hx('b.leg.done') : '')) + '</li>').join('') + '</ul></section>';
    }
    h += '<p class="tip">' + hx('b.home.tip') + '</p>';
    const visited = Object.keys(ws.visited || {}).map(Number).sort((a, b) => a - b);
    if (visited.length > 1) {
      h += '<section class="mon-card fly"><h3>' + hx('b.home.fly') + '</h3><div class="fly-list">' + visited.map(z =>
        // 别的课：这门课的地名做大字、界面语言的名字做小字（world.js 的 townTag；英语课 / 没翻：照旧）
        '<button class="btn small ghost" data-act="wFly" data-z="' + z + '">' + E.W[z].icon + ' ' + ((EW && EW.townTag && safe(() => EW.townTag(z))) || isleName(z)) + (m.badges[z] ? ' 🏅' : '') + '</button>').join('') + '</div></section>';
    }
    h += '<p class="tip">' + hx('b.home.foot', { a: Object.keys(m.badges).length, b: E.W.length }) + '</p>';
    return { top, body: h };
  }

  // ---------- 别的语言的课（tools/course/ENGINE.md §5）：写死的英语里「要开口说的那句」----------
  // 换成这座岛课程里的一句（game.js 的 learnLine：按 key 的哈希固定挑），题面给它的意思。英语课返回 null，调用的地方照旧
  // en：英语原文（台词翻译表里有就用翻好的那句，tools/course/SPEC.md §8）；key：没翻的时候按它的哈希挑课程句子（同一个地方每次同一句）
  // zh：这句的中文意思（有的话，中文界面显示在下面；是内容，不进字表）
  // @i18n-content-calls learnL:3
  const learnL =(key, z, en, zh) => ((E.lang || E.teach) && E.learnLine ? E.learnLine(en || key, z == null ? ((E.S.world && E.S.world.z) | 0) : z, 'sent', key, zh) || (E.lang && en && E.lineOf ? E.lineOf(en, { zh }) : null) : null);   // 公开版：课里一句都还没教过时上面给 null，用翻好的那句，不念英语
  const meanHTML = ln => (ln && ln.mean ? '<div class="say-zh">' + E.esc(ln.mean) + '</div>' : '');
  // 手册介绍（dexEn）：英语课照旧（英文 + 下面的中文意思）；别的课有翻好的（台词翻译表，SPEC §8）显示那句（标读音）+ 界面语言的意思，
  // 没翻的只显示界面语言那份（中文界面中文、英语界面英文，不朗读，ENGINE.md §5）。spk：跟在句子后面的 🔊 按钮
  function dexText(s, spk) {
    const dz = gloss({ zh: s.dexZh, en: s.dexEn });
    if (!E.lang) return '<p class="dex-en">' + E.esc(s.dexEn) + spk + '</p>' + (dz ? '<p class="dex-zh">' + E.esc(dz) + '</p>' : '');
    const ln = E.lineOf ? E.lineOf(s.dexEn, { zh: s.dexZh }) : null;
    if (ln) return '<p class="dex-en">' + E.ruby(ln.t) + spk + '</p>' + (ln.mean ? '<p class="dex-zh">' + E.esc(ln.mean) + '</p>' : '');
    return '<p class="dex-zh">' + E.esc(dz || s.dexEn) + '</p>';
  }
  // ---------- 选初始怪兽：大声说 be my partner! ----------
  let starterLn = null;   // 别的课：这次要说的那句（learnL）
  function starterSheet(id) {
    const s = SPECIES[id], sr = E.speakMode() === 'sr';
    starterLn = learnL('be my partner', 0, s.en + ', be my partner!', s.en + '，做我的伙伴吧！');
    E.openModal('<div class="evo-stage">' + svg(id) + '</div><h2>' + spH(s) + E.esc(zhOfL(s)) + '</h2>' +
      '<p>' + hx('b.st.say') + '</p><div class="say-text" id="st-say">' + E.wordsHTML(starterLn ? starterLn.t : s.en + ', be my partner!') + '</div>' + meanHTML(starterLn) +
      (sr ? '<button class="mic" id="st-mic" data-act="mStarterMic" data-sp="' + id + '">' + E.MIC + '</button><div class="mic-hint" id="st-hint">' + hx('b.mic.say') + '</div>' +
          // AI 打分用不了（没网 / 额度 / 没密钥，评估第 3 条）：可以先跳过，这句放进复习、联网后要补说；说了 3 次还不行也能先跳过
          '<button class="link ai-skip" data-act="mStarterSkip" data-sp="' + id + '" id="st-skip"' + (E.aiDown && E.aiDown() ? '' : ' hidden') + '>' + E.esc(skipTxt()) + '</button>'
        : '<button class="btn leaf wide" data-act="mStarterGo" data-sp="' + id + '">' + hx('b.said') + '</button>') +
      '<div class="row"><button class="btn ghost" data-act="close">' + hx('b.st.other') + '</button><button class="btn ghost" data-act="mSayName" data-sp="' + id + '">' + hx('b.listen') + '</button></div>');
    starterTries = 0;
    E.say(starterLn ? starterLn.t : s.en + ', be my partner!');
  }
  let starterTries = 0;
  async function starterMic(id) {
    const m = $('st-mic'); if (!m) return;
    if (E.RT.listening) { E.stopListening(); return; }
    m.classList.add('on'); m.innerHTML = E.STOP; $('st-hint').textContent = tx('b.mic.on');
    const res = await E.recognize(null, [starterLn ? starterLn.t : 'be my partner']);
    if (!$('st-mic')) return;
    m.classList.remove('on'); m.innerHTML = E.MIC;
    if (res.err && E.FATAL.includes(res.err)) { E.RT.srBroken = true; takeStarter(id); return; }
    const skip = () => { const sk = $('st-skip'); if (sk) { sk.textContent = skipTxt(); sk.hidden = false; } };
    if (!res.alts.length) {
      if (res.fail === 'unheard' || !E.failHint) starterTries++;
      $('st-hint').textContent = E.failHint ? E.failHint(res) : tx('b.mic.again');
      if (starterTries >= 3 || (E.aiDown && E.aiDown())) skip();
      return;
    }
    const r = E.bestScore(starterLn ? starterLn.t : 'be my partner', res.alts);
    if (r.score >= 40) takeStarter(id);
    else { starterTries++; $('st-hint').textContent = tx('b.st.retry', { w: starterLn ? starterLn.t : '' }); if (starterTries >= 3) skip(); }
  }
  // 先跳过：伙伴照样选好，这句放进复习（联网以后要补说）
  function starterSkip(id) {
    E.stopListening();
    if (E.revLater) E.revLater(starterLn ? starterLn.q || { en: starterLn.t } : { en: SPECIES[id].en + ', be my partner!', zh: SPECIES[id].zh + '，做我的伙伴吧！' });
    const L = E.dayLog && E.dayLog(); if (L) L.aiSkip = (L.aiSkip || 0) + 1;
    takeStarter(id);
  }
  function takeStarter(id) {
    const m = M();
    if (m.box.length) return;
    const mon = newMon(id, 5);
    m.box.push(mon); m.team = [mon.uid]; m.dex[id] = 'caught';
    E.save(); E.closeModal(); E.confetti(160); E.SFX.win();
    E.say(SPECIES[id].en + ' joined your team!');
    E.toast(tx('b.st.joined', { name: spN(SPECIES[id]) }), 'gold');
    E.renderHome();
  }

  // ---------- 战斗 ----------
  // 第一大区（初一）的怪兽（dex.js 的 inRegion1；家庭版的番外也会出）；按出没地点和稀有度抽
  const REGION1 = D.list.filter(s => s.r === 1 && !s.legend && !s.starter);
  const isBase = s => D.isBase(s);   // 进化链的第一阶（销售版里上一阶被拿掉的也算）
  const HAB = { grass: ['grass', 'forest', 'town', 'sky'], cave: ['cave', 'mountain', 'ruins', 'night'], water: ['water', 'sea', 'swamp'] };
  const RW = [0, 30, 18, 8, 3, 1];
  const hash = (a, b) => { let h = 2166136261; for (const c of String(a) + '|' + b) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };
  // 一个区域的野生怪兽表：同一个区域每次都一样（6–8 种），越往后越可能出稀有的
  const tableCache = {};
  function wildTable(z, hab) {
    const key = z + hab; if (tableCache[key]) return tableCache[key];
    const want = HAB[hab] || HAB.grass;
    let pool = REGION1.filter(s => isBase(s) && (s.habitat || []).some(h => want.includes(h)) && s.rarity <= 2 + Math.floor(z / 3));
    if (pool.length < 4) pool = REGION1.filter(isBase);
    pool = pool.slice().sort((a, b) => hash(key, a.id) - hash(key, b.id)).slice(0, 6 + (z % 3));
    return (tableCache[key] = pool);
  }
  // 等级够了就用进化后的样子
  function grown(id, lv) { let s = SPECIES[id]; for (let i = 0; i < 2; i++) { const e = (s.evo || []).find(q => q.lv && lv >= q.lv); if (!e) break; s = SPECIES[e.to]; } return s.id; }
  function wildFoe(z, bonus, hab) {
    const tb = wildTable(z, hab || 'grass');
    let r = Math.random() * tb.reduce((a, s) => a + RW[s.rarity || 1], 0), sp = tb[0];
    for (const s of tb) { r -= RW[s.rarity || 1]; if (r <= 0) { sp = s; break; } }
    const lv = zoneLv(z) + (bonus || 0) + rnd(3);
    const mon = newMon(Math.random() < .6 ? grown(sp.id, lv) : sp.id, lv);
    if (Math.random() < SHINY_RATE || window.__forceShiny) mon.shiny = true;
    return mon;
  }
  // 13 个挑战馆各有主题属性
  const GYM = ['flying', 'rock', 'grass', 'psychic', 'steel', 'spark', 'fire', 'poison', 'ground', 'dark', 'ice', 'water', 'dragon'];
  function leaderFoes(z) {
    const t = GYM[z % GYM.length], n = 2 + Math.floor(z / 4), lv = zoneLv(z) + 2;
    let pool = D.list.filter(s => !s.legend && !s.starter && isBase(s) && s.types.includes(t) && s.r <= 2);
    if (!pool.length) pool = REGION1.filter(isBase);
    pool = pool.slice().sort((a, b) => hash('gym' + z, a.id) - hash('gym' + z, b.id));
    return Array.from({ length: n }, (_, k) => { const l = lv + k; return newMon(grown(pool[k % pool.length].id, l + 1), l); });
  }
  const me = () => byUid(B.team[B.ti]);
  const foe = () => B.foes[B.fi];
  const monOf = side => side === 'me' ? me() : foe();
  const hpOf = side => side === 'me' ? B.hp[me().uid] : B.foeHp;
  const addHp = (side, v) => { if (side === 'me') B.hp[me().uid] = Math.max(0, Math.min(stats(me()).hp, B.hp[me().uid] + v)); else { const mx = stats(foe()).hp, G = B.leg; B.foeHp = Math.max(G ? G.floor(mx) : 0, Math.min(G ? G.top(mx) : mx, B.foeHp + v)); } };   // B.leg：神兽的体力停在盾那条线上（中毒、烧伤、混乱也一样），也不会补回开过的那一截

  const curHp = mon => { const max = stats(mon).hp; return mon.hp == null ? max : Math.max(0, Math.min(max, mon.hp)); };
  const able = m => m && !m.egg && curHp(m) > 0;
  const anyAlive = except => M().team.some(u => u !== except && able(byUid(u)));
  // 休息站：体力回满，异常状态全好
  function healAll() { M().box.forEach(m => { m.hp = stats(m).hp; m.st = null; }); E.save(); }
  // 训练师的怪兽：按区域和编号固定，等级够了自动是进化形态
  function trainerFoes(z, seed, count, lv) {
    const pool = wildTable(z, 'grass').concat(wildTable(z, 'water'));
    return Array.from({ length: count }, (_, k) => { const sp = pool[(seed * 5 + k * 3) % pool.length], l = lv + k; return newMon(grown(sp.id, l), l); });
  }
  // 把战斗里的体力写回存档（体力和异常状态会一直保留，到休息站才恢复）
  function writeBack() {
    if (!B) return;
    B.team.forEach(u => { const m = byUid(u); if (m) m.hp = Math.max(0, Math.min(stats(m).hp, Math.round(B.hp[u]))); });
    if (B.leg) B.leg.save(B);   // 神兽剩多少体力、开了几道盾，走到哪记到哪
    E.save();
  }

  // opts：foes 指定对手，trainer {name, emoji} 训练师，onEnd(result) 从大地图进来时战斗结束的回调
  // 战斗音乐：岛主、冠军赛、神兽最燃；训练师（对手、嘘声团）次之；野生最轻快
  function battleMusic(kind, foes, opts) {
    if (kind === 'leader' || opts.rules || foes.some(f => SPECIES[f.sp] && SPECIES[f.sp].legend)) return 'battle_boss';
    return kind === 'trainer' ? 'battle_trainer' : 'battle_wild';
  }
  function startBattle(kind, z, opts) {
    opts = opts || {};
    if (!M().box.length) { E.toast(tx('b.need.starter')); return false; }
    if (!anyAlive()) { E.toast(tx('b.need.rest')); return false; }
    E.primeTTS(); E.ac();
    stopBattle();
    const team = M().team.filter(u => byUid(u) && !byUid(u).egg);
    team.forEach(u => ensureMoves(byUid(u)));
    const foes = opts.foes || (kind === 'wild' ? [wildFoe(z, opts.lvBonus, opts.hab)] : leaderFoes(z));
    foes.forEach(ensureMoves);
    const ti = team.findIndex(u => curHp(byUid(u)) > 0);
    B = {
      kind, z, foes, fi: 0, team, ti, hp: {}, energy: 0, fen: 0, turn: 'intro', over: false, used: new Set([team[ti]]), task: null, tries: 0, usedQ: new Set(),   // usedQ：这一场出过的英语题（不重复）
      onEnd: opts.onEnd, trainer: opts.trainer, look: opts.look || null, result: '', noCatch: !!opts.noCatch, hab: opts.hab, rand: !opts.foes || !!opts.rand,   // rand：随机遇到的（不是剧情 / 目击指定的；homes.js 数着来的老面孔也算）
      onAsk: opts.onAsk || null,   // 答过第一题的时候叫一下（homes.js：答过一题，这一次才算数）
      theme: arenaTheme(z, opts.hab, opts.arena, opts.rules), combo: 0, x0: {},   // theme：2D 背景用；combo：连着说对几次；x0：开战时的等级和经验（结算的经验条从这里长出来）
      stg: { me: newStages(), foe: newStages() }, conf: { me: 0, foe: 0 },
      fpot: kind === 'leader' ? 2 : kind === 'trainer' ? 1 : 0,
      rules: opts.rules || null,
      tag: opts.tag || null,   // 特别的野外对战（今日目击，sighting.js）：{ title 顶上的标题, sub 标题下面的小字, msg 开场那句话前面加的一段, open 开场那句话整句换掉（homes.js 的友好比一场）}
      leg: opts.leg || null,   // 神兽的三道盾、三声呼唤（legend-fight.js）；平常是空的
      turns: opts.turns || 0, moves: 0,   // 新教学的开场（teach/errand.js）：和博士的小怪兽练几下就收（只陪练、输不了，说满就收）；平常是 0
    };
    if (rule('talk')) B.energy = 3;
    if (B.rules) { const b = B; setTimeout(() => { if (live(b)) E.toast(ruleText(ruleNow()), 'gold'); }, 1500); }
    team.forEach(u => { const x = byUid(u); B.hp[u] = curHp(x); B.x0[u] = { lv: x.lv, p: Math.min(1, x.xp / xpNeed(x.lv)) }; });
    B.foeHp = stats(foes[0]).hp; if (B.leg) B.foeHp = B.leg.start(B.foeHp, legTools(B));   // 接着上次的体力打
    B.enter = 'both';
    B.pre = prep(foes.concat(team.map(byUid)).map(spOf));
    foes.forEach(f => { if (M().dex[f.sp] !== 'caught') M().dex[f.sp] = 'seen'; });
    E.save();
    E.show('battle');
    E.music(battleMusic(kind, foes, opts));
    // 3D 战斗画面：设置里选了 2D 流畅或者手机不支持就用原来的 2D 画面
    if (window.Battle3D && (E.S.settings.gfx || 'auto') !== '2d' && E.S.settings.gfxAuto !== '2d') {
      // 画质和大地图同一档：精美最多按 2 倍像素比画（评估第 15 条：3 倍太烫）
      // 毛玻璃（backdrop-filter）只在精美档开
      let tier = (E.S.settings.gfx === 'auto' ? E.S.settings.gfxAuto : E.S.settings.gfx) || 'mid';
      try { if (window.EchoWorld && EchoWorld.gfxTier) tier = EchoWorld.gfxTier(); } catch (e) { /* 大地图还没初始化就按设置 */ }
      // world：大地图开好的战场（world3d-battle.js 的 H）——有它就在原地打，3D 画在大地图那块画布上；没有就是自己的画布 + 老的 theme 布景
      // quality：特效的粒子上限、点光源、发光后期按画质缩减；sfx：设置里关了音效就不放招式音效
      B.host = document.createElement('div'); B.host.className = 'b3-host';   // 3D 那边要加的小东西（睡觉的 Z、大招横幅）放在这里面，renderBattle 把它放进战场
      const types = [...new Set(movesOf(me()).concat(movesOf(foes[0])).map(mv => mv.type))];
      try { B3 = Battle3D.create(B.host, { theme: B.theme, world: opts.world || null, kind, types, shadows: tier !== 'low', dpr: tier === 'high' ? 2 : 1.5, quality: tier, sfx: () => E.S.settings.sfx !== false }); } catch (e) { B3 = null; }
      try { const S = window.BattleSFX; if (S && S.enabled && S.warm && E.S.settings.sfx !== false) S.warm({ types, surface: opts.world && opts.world.surface && opts.world.surface.name }); } catch (e) { /* 忽略 */ }
      B.hi = tier === 'high';
    } else if (window.Battle3D && Battle3D.release) Battle3D.release();   // 这一场用 2D 流畅画面：上一场留着没用的 3D 画面彻底释放（见 battle3d.js 的 park）
    renderBattle();
    if (!isLive()) splash();   // 在原地打：镜头自己甩过去，不放过场
    intro(B);
    return true;
  }
  // 是不是在大地图的世界里打（战场就是大地图那块画布，#battle 透明地浮在上面）
  const isLive = () => !!(B3 && B3.live);
  function stopBattle() {
    if (RO) { RO.disconnect(); RO = null; }
    if (isLive()) $('battle').classList.add('b-out');   // 世界还在动：界面自己淡掉，镜头飞回主角背后（world.js 的 H.end）
    if (B3) { B3.destroy(); B3 = null; }
    document.querySelectorAll('#battle .b-open, #battle .b-ghost, #battle .b-shout, #battle .b-pop').forEach(x => x.remove());
    window.MonTalk?.hush('battle');
    if (!B) return;
    B.over = true;
    clearTimeout(B.defTimer);
    if (B.defDone) { const r = B.defDone; B.defDone = null; r(); }
    E.stopListening();
    B = null;
  }
  // 血量比例 → 颜色：绿 → 黄 → 红，平滑过渡（不是三档跳变）
  function hpColor(p) {
    const G = [148, 62, 44], Y = [45, 96, 52], R = [4, 84, 56];
    const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, k)));
    const c = p > .5 ? mix(Y, G, (p - .5) / .15) : p > .25 ? Y : mix(R, Y, (p - .1) / .15);
    return 'hsl(' + c[0].toFixed(0) + ' ' + c[1].toFixed(0) + '% ' + c[2].toFixed(0) + '%)';
  }
  // ================= 对战的界面（第三版，2026-12-17；分工和接口在 tools/battle/BATTLE.md） =================
  // 战场 #b-arena 铺满整个屏幕（安全区也画），别的都浮在上面：两块名牌 .b-hud、左上角的离开和标题 .p-top、说明条 #b-msg、
  // 操作面板 #b-panel（竖屏从下面升上来，横屏在右边）。面板里有东西 = 在选、在答题；panel('') = 在出招：面板滑走，
  // 整个屏幕都是招式（B3.show），打完有新内容再滑回来。名牌和面板盖住了哪些边由 frameSync() 随时告诉 3D 画面（B3.frame），
  // 2D 画面和说明条用同一组 CSS 变量（--ft 上 / --fr 右 / --fb 下 / --fl 左）让开
  // 每种属性的第二个颜色（亮的那个）：卡片的渐变、名牌和面板的描边光
  const T2 = { normal: '#ece6ff', fire: '#ffc93d', water: '#6fe6ff', grass: '#c2f05a', spark: '#fff27a', ice: '#e8fcff', fight: '#ff9d5c', poison: '#f29bff', ground: '#f9dd90', flying: '#dcf2ff', psychic: '#ffbfe8', bug: '#e8f774', rock: '#f4e2a8', ghost: '#cdb0ff', dragon: '#86d4ff', dark: '#bb8cff', steel: '#e4f3ff' };
  const tcs = ty => '--tc:' + (ty === 'normal' ? '#8a86a8' : TYPES[ty].color) + ';--t2:' + (T2[ty] || '#fff');
  const LANDQ = window.matchMedia ? matchMedia('(orientation: landscape) and (max-height: 600px)') : { matches: false };
  const UICO = {
    ball: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12.3 2.4a9 9 0 0 1 9.1 9.1c0 5.6-4.2 9.9-9.8 9.9H3.2c1.8-1.5 2.3-3 2.4-4.6a9 9 0 0 1 6.7-14.4z"/><path d="M8.2 13.6a4.7 4.7 0 1 1 8.7-1.5 3.1 3.1 0 0 1-5.6 1.4 1.8 1.8 0 0 1 2.2-2.6" fill="none" stroke="rgba(8,14,34,.7)" stroke-width="1.9" stroke-linecap="round"/></svg>',
    swap: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 3.2 3 7.8l5 4.6V9.3h10.2a1.5 1.5 0 0 0 0-3H8V3.2zm8 8.4v3.1H5.8a1.5 1.5 0 0 0 0 3H16v3.1l5-4.6-5-4.6z"/></svg>',
    bag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M8.4 5.2a3.6 3.6 0 0 1 7.2 0c2.4.9 3.9 3.2 3.9 6.1v7.4a2.4 2.4 0 0 1-2.4 2.4H6.9a2.4 2.4 0 0 1-2.4-2.4v-7.4c0-2.9 1.5-5.2 3.9-6.1zm2-.4h3.2a1.6 1.6 0 0 0-3.2 0zM7.4 13v4.8h9.2V13h-3v1.7h-3.2V13h-3z"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.6 5 7.6 12l7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6.5 6.5 11 11m0-11-11 11" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>',
    lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M6.8 10V7.7a5.2 5.2 0 0 1 10.4 0V10h.6a1.7 1.7 0 0 1 1.7 1.7v6.8a1.7 1.7 0 0 1-1.7 1.7H6.2a1.7 1.7 0 0 1-1.7-1.7v-6.8A1.7 1.7 0 0 1 6.2 10h.6zm2.5 0h5.4V7.7a2.7 2.7 0 0 0-5.4 0V10z"/></svg>',
    gem: '<svg viewBox="0 0 24 28" aria-hidden="true"><path class="g0" d="M12 1 22 8v12l-10 7L2 20V8z"/><path class="g1" d="M12 1 22 8l-10 5L2 8z"/><path class="g2" d="M12 13v14L2 20V8z"/><path class="gz" d="M13.6 6.6 7.6 15h3.7l-1 6.4 6.1-8.6h-3.8z"/></svg>',
    cup: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M14 13H6c0 12 4 18 13 19M50 13h8c0 12-4 18-13 19" fill="none" stroke="#f0a81c" stroke-width="5" stroke-linecap="round"/><path d="M14 7h36c0 20-5 31-14 34v8h-8v-8C19 38 14 27 14 7z" fill="#ffc93c"/><path d="M20 7h9c-1 15 0 25 3 33-8-3-12-14-12-33z" fill="#fff1b0"/><path d="M19 57c0-5 5-8 13-8s13 3 13 8z" fill="#f0a81c"/><path d="m32 13 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9z" fill="#fff"/></svg>',
    medal: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M17 3h12l8 22-11 4zM47 3H35l-8 22 11 4z" fill="#4c7df0"/><path d="M17 3h6l8 22-5 4zM47 3h-6l-8 22 5 4z" fill="#86acff"/><circle cx="32" cy="41" r="20" fill="#f0a81c"/><circle cx="32" cy="41" r="15.5" fill="#ffd24d"/><path d="M21 36a15.5 15.5 0 0 1 19-8L25 53a15.5 15.5 0 0 1-4-17z" fill="#fff1b0" opacity=".8"/><path d="m32 30 3.3 6.8 7.4 1-5.4 5.2 1.3 7.4-6.6-3.5-6.6 3.5 1.3-7.4-5.4-5.2 7.4-1z" fill="#fff"/></svg>',
    moon: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M41 6a27 27 0 1 0 17 37A24 24 0 0 1 41 6z" fill="#9db4ff"/><path d="M41 6a27 27 0 0 0-24 47C13 34 22 14 41 6z" fill="#dbe4ff"/><path d="M42 20h11L43 32h11M33 33h8l-7 9h8" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };
  // 名牌：怪兽的头像 + 名字（✨稀有色）+ 等级、血条（掉血时后面留一截浅色慢慢缩）、属性 / 异常状态（开场练三下 B.turns 不出属性牌子：这时还用不上，TEACH.md §2.1 最多 90 个词）；
  // 下面挂着一排：自己的是三颗能量水晶，训练师 / 岛主的是还剩几只，后面跟着能力升降
  function plate(side, mon, name, extra) {
    const mine = side === 'me', max = stats(mon).hp, p = Math.max(0, mine ? B.hp[mon.uid] : B.foeHp) / max, w = (p * 100) + '%';
    const id = mine ? 'my' : 'foe', ty = SPECIES[mon.sp].types;
    return '<div class="hpcard ' + side + (B.enter === 'both' || B.enter === side ? ' enter' : '') + '" style="' + tcs(ty[0]) + '">' +
      '<span class="hp-pic" aria-hidden="true">' + svgMon(mon) + '</span>' +
      '<div class="hp-in"><div class="hp-top"><b>' + (mon.shiny ? '<span class="shiny" title="' + hx('b.shiny') + '">✨</span>' : '') + name + '</b><span class="hp-lv"><small>Lv</small>' + mon.lv + '</span></div>' +
      '<div class="hpbar" title="' + hx('b.hp') + '"><span class="hp-ghost" id="b-' + id + 'ghost" style="width:' + w + '"></span><i id="b-' + id + 'hp" style="width:' + w + ';background-color:' + hpColor(p) + '"></i></div>' +
      '<div class="hp-foot"><div class="chips">' + (B.turns ? '' : chips(mon.sp)) + '<span class="st-chip" id="b-' + id + 'st"></span></div>' + (mine ? '<span class="hp-n" id="b-myhpn"></span>' : '') + '</div></div>' +
      '<div class="hp-sub">' + (extra || '') + '<span class="stg" id="b-' + id + 'stg"></span></div></div>';
  }
  // 放不下就把字缩小一点（名字不省略成「Nightpan…」），最小 min
  function fitText(el, min) {
    if (!el) return;
    el.style.fontSize = el.style.letterSpacing = '';
    let s = parseFloat(getComputedStyle(el).fontSize) || 16;
    const over = () => el.scrollWidth > el.clientWidth + .5;
    if (s > min && over()) {   // 先按比例估一步，再半号半号地找（以前从头试，每试一次整页排一次版，长名字要试十几次）
      const guess = Math.floor(s * el.clientWidth / Math.max(1, el.scrollWidth) * 2) / 2 + .5; if (guess < s) { s = Math.max(min, guess); el.style.fontSize = s + 'px'; }
      for (let i = 0; i < 16 && s > min && over(); i++) { s = Math.max(min, s - .5); el.style.fontSize = s + 'px'; }
    }
    if (over()) el.style.letterSpacing = '-.06em';   // 最小了还差一点（日语名字七八个假名）：字距收紧
    return !over();
  }
  // 属性牌子放不下（英语界面双属性、又中了毒）：只留图标
  function fitPlates() {
    document.querySelectorAll('#b-arena .hpcard').forEach(c => {
      fitText(c.querySelector('.hp-top b'), 10.5);
      const ch = c.querySelector('.chips'); if (!ch) return;
      ch.classList.remove('tight');
      if (ch.scrollWidth > ch.clientWidth + 1) ch.classList.add('tight');
    });
  }
  // ---------- 场边的人（3D 的 B3.setTrainer；2D 画面用立绘） ----------
  const heroLook = () => { const P = window.EchoPeople, l = P && P.LOOKS ? (E.S.player && E.S.player.gender === 'girl' ? P.LOOKS.girl : P.LOOKS.boy) : null; return l && window.EchoFit && EchoFit.dress ? EchoFit.dress(l) : l; };   // 换了衣服，对战里也穿着
  // 岛主长什么样：地图上写了造型的照写的；没写的按岛的先后（和 world.js 的 LEADER_LOOK 一样；那边给了 EchoWorld.leaderLook 就用那边的）。先看地图：leaderLook 对 2 / 3 / 4 岛只给得出最后那位（从菜单直接约战时三位都变成他）
  const LEADER_ID = ['polly', 'strong', 'grannyT', '', 'octo', 'tr2', 'farmer', 'clown', 'hiker', 'guard', 'swimmer', 'fisher', 'leader'];
  function foeLook(b) {
    const P = window.EchoPeople; if (!P || !P.LOOKS || !b || b.kind === 'wild') return null;
    const by = k => (P.MODELS && P.MODELS[k]) || P.LOOKS[k] || null;
    const own = (b.trainer && b.trainer.look) || b.look;   // 大地图给了造型（opts.trainer.look / opts.look）就用它
    if (own) return typeof own === 'string' ? by(own) : own;
    if (b.kind === 'trainer') { const m = /people2d\/([\w-]+)_p\.webp/.exec((b.trainer && b.trainer.img) || ''); return m ? by(m[1]) : null; }   // 只给了头像：按文件名认出是谁
    try {
      const g = window.EchoMaps && EchoMaps.get('i' + b.z + 'G'), n = g && g.npcs && g.npcs.find(q => q.role === 'leader');
      if (n && n.look) return typeof n.look === 'string' ? by(n.look) : n.look;
      if (window.EchoWorld && EchoWorld.leaderLook) return EchoWorld.leaderLook(b.z);
    } catch (e) { /* 地图读不到就按编号 */ }
    return by(LEADER_ID[b.z]) || by('leader');
  }
  // 训练师的动作：'command' 指挥 / 'cheer' 高兴 / 'sad' 难过 / 'throw' 扔
  const cue = (side, k) => { if (B3 && B3.cue) { try { B3.cue(side, k); } catch (e) { /* 没有模型就算了 */ } } };
  // 战斗第三版新增的界面音效（select / number / ready）
  const sfxCue = (name, o) => { try { const S = window.BattleSFX; if (S && S.enabled && S.play && S.CUES && S.CUES.includes(name) && E.S.settings.sfx !== false) S.play(name, o); } catch (e) { /* 忽略 */ } };
  const addEnergy = n => { const was = B.energy; B.energy = Math.min(3, B.energy + n); if (was < 3 && B.energy >= 3) { const u = movesOf(me()).find(x => x.tier === 2); sfxCue('ready', { type: u ? u.type : spOf(me()).types[0] }); } };
  function dressTrainers() {
    if (!B3 || !B3.setTrainer) return;
    try { B3.setTrainer('me', heroLook()); B3.setTrainer('foe', foeLook(B)); } catch (e) { /* 忽略 */ }
  }
  // 2D 画面：人的立绘站在自己怪兽后面
  const stand2D = (side, look) => { const P = window.EchoPeople; return look && P && P.standing ? '<img class="p2d ' + side + '" src="' + P.standing(look) + '" alt="" aria-hidden="true">' : ''; };
  // ---------- 界面盖住了哪几边 ----------
  let FRAME = null, MINE = null;   // 上一次告诉 3D 画面的数；MINE：在盯着界面大小的 ResizeObserver 盯的是哪一场
  function frameNow() {
    const ar = $('b-arena'), p = $('b-panel'), hud = ar && ar.querySelector('.b-hud');
    if (!ar || !p || !hud) return null;
    const W = ar.clientWidth, H = ar.clientHeight, land = LANDQ.matches, f = { top: 0, right: 0, bottom: 0, left: 0 };
    const pic = hud.querySelector('.hp-pic');   // 横屏：名牌在两个角上，下面那排水晶只占左右两小块，不算盖住
    f.top = Math.round(hud.offsetTop + (land && pic ? pic.offsetHeight + 8 : hud.offsetHeight));
    if (p.childElementCount) { if (land) f.right = Math.round(W - p.offsetLeft); else f.bottom = Math.round(H - p.offsetTop); }
    return { f, W, H, land };
  }
  // 大小一变就对一次：CSS 变量（2D 画面、说明条、跳出来的字）+ 3D 画面的镜头
  function frameSync(force) {
    const n = B && frameNow(); if (!n) return;
    const s = $('battle').style, { f, W, H, land } = n, m = $('b-msg');
    const put = (k, v) => { if (s.getPropertyValue(k) !== v) s.setProperty(k, v); };   // 没变就不写：写一次，整个对战界面的样式要重算一遍
    put('--ft', f.top + 'px'); put('--fr', f.right + 'px'); put('--fb', f.bottom + 'px');
    // 竖屏面板开着时，说明条在面板上面：也算盖住的
    const rib = !land && f.bottom && m && m.offsetHeight ? m.offsetHeight + 8 : 0, bot = f.bottom + rib;
    const free = Math.max(120, H - f.top - bot), hz = f.top + free * (land ? .5 : .44), gr = H - bot - hz;   // 2D：地平线、脚踩在哪
    put('--hz', hz.toFixed(0) + 'px');
    put('--ym', (hz + gr * (land ? .74 : .86)).toFixed(0) + 'px'); put('--yf', (hz + gr * (land ? .66 : .34)).toFixed(0) + 'px');
    put('--ms', Math.min((W - f.right) * (land ? .34 : .46), free * (land ? .74 : .56), 320).toFixed(0) + 'px');
    if (!B3 || !B3.frame || B.away) { if (B.away) FRAME = null; return; }
    const g = { top: f.top, right: f.right, bottom: bot, left: f.left }, q = FRAME;
    if (!force && q && ['top', 'right', 'bottom', 'left'].every(k => Math.abs(q[k] - g[k]) < 3)) return;
    FRAME = g;
    try { B3.frame(g, B.turn === 'intro' ? 0 : 260); } catch (e) { /* 忽略 */ }
  }
  // 出招：面板滑走（on = true）/ 回来选招、答题（false）
  function away(on) {
    if (!B || B.away === on) return;
    B.away = on; B.quick = false;
    const el = $('battle'); el.classList.toggle('b-away', on); el.classList.remove('b-quick');
    if (B3 && B3.show) { try { B3.show(on); } catch (e) { /* 忽略 */ } }
  }
  // 出招的时候点一下屏幕：这一招剩下的快进（3D 的 B3.hurry；「多看一会儿」的停顿也跟着快三倍）
  function hurry(e) {
    if (!B || !B.away || B.over || B.turn === 'done' || (e && e.target && e.target.closest && e.target.closest('button, a'))) return;
    B.quick = true; $('battle').classList.add('b-quick');
    if (B3 && B3.hurry) { try { B3.hurry(true); } catch (e2) { /* 忽略 */ } }
  }
  // 只是「给人看一会儿」的停顿（打中以后、状态变化）：快进时三倍速过去。答题、打分的时间不走这里
  function rest(ms) {
    return new Promise(done => {
      let left = ms, t = Date.now();
      const step = () => { const n = Date.now(); left -= (n - t) * (B && B.quick ? 3 : 1); t = n; if (left <= 0 || !B) done(); else setTimeout(step, Math.min(left, 50)); };
      setTimeout(step, Math.min(ms, 50));
    });
  }
  // ---------- 开战的过场 ----------
  // 两块斜的色板从两边合上（自己的、对手的，各站着自己的人 / 怪兽），模型备好、对手出场的那一刻沿着斜边划开。只动一次，不闪
  function splash() {
    if (E.reduced || !B) return;
    const m = me(), f = foe(), P = window.EchoPeople, wild = B.kind === 'wild', hl = wild ? null : heroLook(), fl = wild ? null : foeLook(B);
    const d = document.createElement('div'), man = look => look && P && P.standing;
    const half = (side, look, mon, name) => {
      const ty = SPECIES[mon.sp].types[0];
      return '<div class="bo-h ' + side + '" style="' + tcs(ty) + '"><i class="bo-rays"></i><i class="bo-dots"></i><span class="bo-wm">' + TICON[ty] + '</span>' +
        '<span class="bo-p' + (man(look) ? ' man' : '') + '">' + (man(look) ? '<img src="' + P.standing(look) + '" alt="">' : svgMon(mon)) + '</span>' + (name ? '<b class="bo-n">' + name + '</b>' : '') + '</div>';
    };
    d.className = 'b-open o-' + B.kind; d.setAttribute('aria-hidden', 'true');
    d.innerHTML = half('foe', fl, f, wild ? spN(SPECIES[f.sp]) : B.kind === 'leader' ? E.esc(bossName(B.z)) : E.esc(trWho(B.trainer))) + half('me', hl, m, E.esc(man(hl) ? (E.S.player && E.S.player.name) || '' : nm(m))) +
      '<div class="bo-cut"></div>' + (wild ? '<b class="bo-vs one"><u>!</u></b>' : '<b class="bo-vs"><u>V</u><u>S</u></b>');
    $('battle').appendChild(d);
    B.openT = Date.now();
  }
  async function openDone(b) {
    const d = document.querySelector('#battle .b-open'); if (!d) return;
    await sleep(Math.max(0, 850 - (Date.now() - b.openT)));
    d.classList.add('out'); setTimeout(() => d.remove(), 560);
    await sleep(120);
  }
  // ---------- 念得好：「完美！」+ 几连击 ----------
  // perfect：AI 打分 85 以上而且没看提示（和暴击同一条线）；good：55 以上；别的不出，连击断掉
  function shout(t, score, measured) {
    if (!B || !t || t.shouted) return;
    t.shouted = true;
    if (score < 55 || t.listen) { B.combo = 0; return; }
    B.combo++;
    const perfect = measured && score >= 85 && !B.hinted, d = document.createElement('div');
    d.className = 'b-shout ' + (perfect ? 'perfect' : 'good'); d.setAttribute('aria-hidden', 'true');
    const txt = tx(perfect ? 'b.fx.perfect' : 'b.fx.good');
    d.innerHTML = (perfect ? '<span class="sh-rays"></span><span class="sh-ring"></span>' : '') + '<b data-t="' + E.esc(txt) + '">' + E.esc(txt) + '</b>' + (B.combo > 1 ? '<em>' + hx('b.fx.combo', { n: B.combo }) + '</em>' : '');
    $('battle').appendChild(d);
    setTimeout(() => d.remove(), 1300);
  }
  // 3D 画面坐进战场：自己的画布挂在战场最底下；在世界里打就没有自己的画布（画在大地图那块上），#battle 变透明
  function seat() {
    const ar = $('b-arena'), lv = isLive(); if (!ar || !B3) return;
    ar.classList.add('is3d'); $('battle').classList.toggle('b-live', lv);
    if (B.host && B.host.parentNode !== ar) ar.prepend(B.host);
    if (!lv && B3.canvas && !ar.contains(B3.canvas)) B3.mount(ar);
  }
  // 大地图的渲染器重建过（3D 画面丢了又回来）：换到新的世界上接着打，面板、血量都不动。H 是空的 = 世界开不出来了，3D 那边自己开画布；那也不行就用 2D 画面打完
  function rehost(H) {
    if (!B || !B3) return false;
    try { if (B3.rehost) B3.rehost(H || null); } catch (e) { /* 下面按结果处理 */ }
    const ar = $('b-arena'); if (!ar) return false;
    if (!isLive() && !B3.canvas) {
      try { B3.destroy(); } catch (e) { /* 忽略 */ }
      B3 = null; ar.classList.remove('is3d'); if (B.host) B.host.remove();
      const el = $('battle'); el.classList.remove('b-live', 'b-3d'); el.classList.add('b-2d');
      ar.insertAdjacentHTML('afterbegin', arenaBG() + stand2D('me', heroLook()) + stand2D('foe', foeLook(B)));
    } else seat();
    frameSync(true);
    return true;
  }
  // 转屏（竖屏 ⇄ 横屏）后战斗画面跟着重新算大小
  // 对战画面跟着屏幕变大小。转屏以后隔一会儿再对两次：iPhone 上 resize 事件来的时候版面还没排完（和大地图一样，见 world.js）
  const b3Fit = () => { if (B && B3 && document.getElementById('b-arena')) { try { B3.resize(); } catch (e) { /* 忽略 */ } } };
  window.addEventListener('resize', () => { b3Fit(); setTimeout(b3Fit, 250); setTimeout(b3Fit, 700); });
  window.addEventListener('orientationchange', () => { setTimeout(b3Fit, 250); setTimeout(b3Fit, 700); });
  function renderBattle() {
    const w = E.W[B.z], f = foe(), m = me(), sf = SPECIES[f.sp], sm = SPECIES[m.sp], both = B.enter === 'both', root = $('battle');
    const en = s => both || B.enter === s;
    // 2D 画面：两只怪兽侧面对站，脚下一块软影子带一点属性色；人的立绘站在后面
    const mon2D = s => { const x = s === 'me' ? m : f, sp = s === 'me' ? sm : sf; return '<div class="pad ' + s + '" style="--rc:' + TYPES[sp.types[0]].color + '"></div><div class="mon ' + s + (en(s) ? ' enter' : '') + '" id="b-' + s + '">' + svgMon(x) + '</div>'; };
    const energy = '<span class="b-energy" id="b-energy" title="' + hx('b.energy') + '">' + [0, 1, 2].map(() => '<span class="off">' + UICO.gem + '</span>').join('') + '</span>';
    const balls = B.kind !== 'wild' ? '<div class="balls" title="' + hx('b.foeLeft') + '">' + B.foes.map((x, i) => '<span class="' + (i < B.fi ? 'down' : i === B.fi ? 'now' : '') + '"></span>').join('') + '</div>' : '';
    const cards = { me: () => plate('me', m, E.lang ? (m.nick ? E.esc(m.nick) : spH(SPECIES[m.sp])) : nm(m), energy), foe: () => plate('foe', f, E.lang ? spH(sf) : sf.en, B.leg ? B.leg.plate() : balls) };
    const old = $('b-arena');
    if (both || !old) {
      const face = B.kind === 'trainer' ? (B.trainer.img ? '<img src="' + B.trainer.img + '" alt="">' : '') : B.kind === 'leader' ? (() => { const l = foeLook(B), P = window.EchoPeople; return l && P.portrait ? '<img src="' + P.portrait(l) + '" alt="">' : '<span>' + w.boss.emoji + '</span>'; })() : '';
      root.className = 'k-' + B.kind + (B3 ? ' b-3d' : ' b-2d') + (B.hi ? ' b-hi' : ''); root.dataset.p = '';   // 上一场的结算留下的记号也清掉
      root.innerHTML =
        '<div class="arena" id="b-arena" style="--wc:' + w.color + '">' + (B3 ? '' : arenaBG() + stand2D('me', heroLook()) + stand2D('foe', foeLook(B))) + '<div class="b-mons">' + mon2D('me') + mon2D('foe') + '</div><div class="b-hud">' + cards.me() + cards.foe() + '</div></div>' +
        '<div class="p-top"><button class="x" data-act="bFlee" aria-label="' + hx('b.leave') + '">' + UICO.x + '</button>' + (face ? '<span class="trainer">' + face + '</span>' : '') + '<div class="th-title"><b>' + (B.tag && B.tag.title ? B.tag.title : B.kind === 'wild' ? hx('b.title.wild') : B.kind === 'trainer' ? hx('b.title.trainer', { name: trWho(B.trainer) }) : hx('b.title.leader', { name: bossName(B.z) })) + '</b>' + (B.tag && B.tag.sub === '' ? '' : '<small>' + (B.tag && B.tag.sub ? E.esc(B.tag.sub) : hx('b.title.zone', { n: B.z + 1, isle: isleName(B.z) })) + '</small>') + '</div></div>' +   // tag.sub 给空字（开场练三下）：只写名字，不写「第 1 区 · …」那一行
        '<div class="b-msg" id="b-msg" aria-live="polite"></div><div class="b-panel" id="b-panel"></div>';
      const ar = $('b-arena');
      if (!root._bt) { root._bt = true; root.addEventListener('pointerdown', hurry); }   // #battle 一直在页面上，只接一次
      if (B3) { seat(); dressTrainers(); }
      else ar.querySelectorAll('.p2d').forEach(i => { i.onerror = () => i.remove(); });
      FRAME = null; B.away = undefined; away(true);
      // 面板变高变矮、转屏、说明条变成两行：马上重新算露出来的那一块；战场大小变了 3D 画面跟着重新算
      if (window.ResizeObserver) {
        if (RO) RO.disconnect();
        const aw = { w: 0, h: 0 };
        RO = new ResizeObserver(() => {
          if (!ar.isConnected || !B) return;
          if (ar.clientWidth !== aw.w || ar.clientHeight !== aw.h) { aw.w = ar.clientWidth; aw.h = ar.clientHeight; if (B3) { try { B3.resize(); } catch (e) { /* 忽略 */ } } fitPlates(); }
          frameSync();
        });
        [ar, $('b-panel'), $('b-msg'), ar.querySelector('.b-hud')].forEach(x => RO.observe(x));
      }
    } else {
      // 换怪兽 / 对手下一只：只换那一边的名牌和怪兽，场地、面板都不动
      ['me', 'foe'].filter(en).forEach(s => {
        old.querySelector('.hpcard.' + s).outerHTML = cards[s]();
        old.querySelectorAll('.b-mons > .' + s).forEach(x => x.remove());
        old.querySelector('.b-mons').insertAdjacentHTML('beforeend', mon2D(s));
      });
      msg(''); panel('');
    }
    if (B3) {
      B.rig3 = B.rig3 || {};
      // 刚开战、这只怪兽会动的模型还在下载（intro 里最多等 2.5 秒）：先不放程序拼的替身，等 upgrade3D() 再放——
      // 替身多半用不上，白建一遍、白编译一遍它的着色器，正好挤在开场最忙的那一秒
      const later = sp => B.turn === 'intro' && !!B.pre && !!(Mon3D.hasModel && Mon3D.isLoaded && Mon3D.hasModel(sp) && !Mon3D.isLoaded(sp));
      const put = (side, sp) => { if (later(sp)) { delete B.rig3[side]; return; } B3.setMon(side, sp, true); B.rig3[side] = !!(Mon3D.isLoaded && Mon3D.isLoaded(sp)); };
      if (en('foe')) put('foe', spOf(f));
      if (en('me')) put('me', spOf(m));
    }
    B.enter = '';
    updHp(); fitPlates(); frameSync(true);
  }
  // 战斗场地的样子：洞穴暗、雪地白，其余是草地
  // 各岛的战斗场地：沙滩、糖果色、农田、雪地、雾里的古迹……（ground 取自远景画里空地的颜色，bdFloor 是画里空地从多高开始）
  const ARENAS = {
    hello: { sky1: '#7cc8f0', sky2: '#e6f6ff', ground: '#ebc684', hill: '#9ad66e', pad: '#fff4d6', rim: '#d9643a', backdrop: 'assets/arena/hello.jpg', bdFloor: .63 },
    crayon: { sky1: '#a7d8ff', sky2: '#fff0f7', ground: '#f3d493', hill: '#f7b9c9', pad: '#fff7b3', rim: '#f06292', backdrop: 'assets/arena/crayon.jpg', bdFloor: .66 },
    farm: { sky1: '#8fd0f0', sky2: '#fff6de', ground: '#f4d28d', hill: '#e0a24a', pad: '#f3e1b0', rim: '#a0703c', backdrop: 'assets/arena/farm.jpg', bdFloor: .65 },
    school: { sky1: '#86c5f0', sky2: '#eef8ff', ground: '#f4d089', hill: '#b5543c', pad: '#e8e2d4', rim: '#6d4c41', backdrop: 'assets/arena/school.jpg', bdFloor: .66 },
    lab: { sky1: '#8fd3f4', sky2: '#f2fbff', ground: '#f5cf83', hill: '#9fb4c0', pad: '#ffffff', rim: '#5c6bc0', backdrop: 'assets/arena/lab.jpg', bdFloor: .65 },
    circus: { sky1: '#ffb74d', sky2: '#fff3d6', ground: '#f6ce7e', hill: '#e53935', pad: '#fff6e0', rim: '#e53935', backdrop: 'assets/arena/circus.jpg', bdFloor: .66 },
    spring: { sky1: '#4aa0e0', sky2: '#ffe9cf', ground: '#e8c98f', hill: '#b9583c', pad: '#fff3dc', rim: '#5fd3cf', backdrop: 'assets/arena/spring.jpg', bdFloor: .66 },   // 暖泉岛：狮头石、白汽、海（不能在原地打、流畅模式的时候用）
    clock: { sky1: '#9fb7c9', sky2: '#f0ebe0', ground: '#c19f78', hill: '#6b4f45', pad: '#cfc6b6', rim: '#4f9e8a', backdrop: 'assets/arena/clock.jpg', bdFloor: .67 },
    party: { sky1: '#ffc1d9', sky2: '#fff8ec', ground: '#f1cd93', hill: '#ff8fb1', pad: '#fff4e0', rim: '#ff80ab', backdrop: 'assets/arena/party.jpg', bdFloor: .66 },
    jungle: { sky1: '#79c7a0', sky2: '#e8f7e0', ground: '#f2cb8d', hill: '#1f6f2f', pad: '#fbeccb', rim: '#6d4121', backdrop: 'assets/arena/jungle.jpg', bdFloor: .70 },
    city: { sky1: '#9fb7d0', sky2: '#eef3f8', ground: '#9fa7b0', hill: '#78909c', pad: '#dfe3e6', rim: '#ffca28', backdrop: 'assets/arena/city.jpg', bdFloor: .71 },
    sports: { sky1: '#6fc3ff', sky2: '#eaf8ff', ground: '#d1ae7b', hill: '#ff7043', pad: '#ffffff', rim: '#1e88e5', backdrop: 'assets/arena/sports.jpg', bdFloor: .70 },
    snow: { sky1: '#a9c9e0', sky2: '#eef6fb', ground: '#dbe5fa', hill: '#cfe3ee', pad: '#ffffff', rim: '#9fc3d6', backdrop: 'assets/arena/snow.jpg', bdFloor: .68 },
    ruins: { sky1: '#9aa6a8', sky2: '#e4e6e0', ground: '#af9a72', hill: '#8f8a80', pad: '#cfc6b3', rim: '#6d8b5a', backdrop: 'assets/arena/ruins.jpg', bdFloor: .71 },
    // 英语冠军赛（四位擂主和冠军的对战都带 rules）：体育场
    league: { sky1: '#3f6fd8', sky2: '#dfe9ff', ground: '#d2b494', hill: '#5c6bc0', pad: '#ffffff', rim: '#ffca28', backdrop: 'assets/arena/league.jpg', bdFloor: .74 },
  };
  // 场地的 backdrop 是远景画（assets/arena/*.jpg，约 21:9～3:1，下面三成多是空地），没有这张图就用程序画的小山
  function arenaTheme(z, hab, arena, rules) {
    if (rules) return ARENAS.league;
    if (hab === 'cave') return { sky1: '#231b24', sky2: '#4a3a36', ground: '#877569', hill: '#3a2e28', pad: '#c2b09a', rim: '#7fb8ff', backdrop: 'assets/arena/cave.jpg', bdFloor: .73 };
    if (hab === 'water' && arena === 'under') return { sky1: '#0f4c63', sky2: '#2f8fa8', ground: '#d8c79a', hill: '#2c7a6a', pad: '#e0cfa0', rim: '#4fc3f7' };
    const key = ARENAS[arena] ? arena : window.EchoMaps ? EchoMaps.themeOf(z) : null;
    if (ARENAS[key]) return ARENAS[key];
    if (z === 11) return { sky1: '#a9c9e0', sky2: '#eef6fb', ground: '#eef4f8', hill: '#cfe3ee', pad: '#ffffff', rim: '#9fc3d6' };
    return { rim: E.W[z] ? E.W[z].color : '#7aa85a' };
  }
  const STAT_ZH = k => tx('b.stat.' + k);   // 能力升降小标签：攻 / 防 / 速
  function updHp() {
    const f = foe(), m = me();
    const fmax = stats(f).hp, mmax = stats(m).hp, fh = Math.max(0, B.foeHp), mh = Math.max(0, B.hp[m.uid]);
    const bar = (id, v, max) => {
      const e = $(id + 'hp'), g = $(id + 'ghost'); if (!e) return;
      const p = v / max; e.style.width = (p * 100) + '%'; e.style.backgroundColor = hpColor(p); e.className = p > .5 ? '' : p > .2 ? 'mid' : 'low';
      if (g) g.style.width = (p * 100) + '%';   // 浅色的那截晚一点才缩（CSS 里有延迟）
    };
    bar('b-foe', fh, fmax); bar('b-my', mh, mmax);
    // 战斗中升级：名牌上的等级跟着变
    [['me', m], ['foe', f]].forEach(([side, mon]) => { const lv = document.querySelector('#b-arena .hpcard.' + side + ' .hp-lv'); if (lv) lv.innerHTML = '<small>Lv</small>' + mon.lv; });
    const n = $('b-myhpn'); if (n) n.textContent = Math.round(mh) + ' / ' + mmax;
    // 能量水晶：一颗一颗亮（刚亮的那颗鼓一下），三颗都满了整排发光——大招能放了
    const en = $('b-energy');
    if (en) { [...en.children].forEach((x, k) => { const on = k < B.energy, was = x.classList.contains('on'); x.className = on ? (was ? x.className : 'on new') : 'off'; }); en.classList.toggle('full', B.energy >= 3); }
    [['me', 'b-myst', 'b-mystg'], ['foe', 'b-foest', 'b-foestg']].forEach(([side, sid, gid]) => {
      const mon = monOf(side), st = mon.st, e1 = $(sid), e2 = $(gid);
      if (e1) { e1.textContent = st ? label(STATUS[st]) : B.conf[side] ? label(STATUS.conf) : ''; e1.style.setProperty('--sc', st ? STATUS[st].color : '#ec407a'); e1.hidden = !st && !B.conf[side]; }
      if (e2) e2.innerHTML = Object.entries(B.stg[side]).filter(([, v]) => v).map(([k, v]) => '<span class="' + (v > 0 ? 'up' : 'down') + '">' + E.esc(STAT_ZH(k)) + (v > 0 ? '↑' : '↓') + Math.abs(v) + '</span>').join('');
    });
    fitPlates();
  }
  // 说明条：每换一句重新滑进来一下
  const msg = t => { const e = $('b-msg'); if (e) e.innerHTML = t ? '<span class="bm">' + t + '</span>' : ''; };
  // 面板：'' = 收走（出招）。收走时原来的内容留一份影子滑出去（没有 id 和按钮），#b-panel 自己当场就空了
  // kind：menu 选招 / task 说 / def 防守 / res 结算（样式按它分；横屏宽度、要不要说明条也按它）
  function panel(h, kind) {
    const e = $('b-panel'); if (!e || !B) return;
    $('battle').dataset.p = h ? kind || 'task' : '';
    if (h && kind !== 'menu' && kind !== 'res') window.MonTalk?.hush();   // 要玩家开口了：怪兽当场闭嘴
    if (!h) {
      if (e.childElementCount && !E.reduced) {
        const g = e.cloneNode(true);
        g.removeAttribute('id'); g.className = 'b-panel b-ghost'; g.setAttribute('aria-hidden', 'true'); g.inert = true;
        g.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); g.querySelectorAll('[data-act]').forEach(x => { x.removeAttribute('data-act'); x.tabIndex = -1; });
        e.after(g); setTimeout(() => g.remove(), 320);
      }
      e.innerHTML = ''; e.className = 'b-panel';
      away(true);
    } else {
      const fresh = B.away !== false;
      e.innerHTML = h;
      e.className = 'b-panel' + (fresh ? ' rise' : '');
      away(false);
    }
    frameSync();
  }

  async function intro(b) {
    const f = foe(), sf = SPECIES[f.sp], wild = b.kind === 'wild';
    // 模型要下载（最多等 2.5 秒）。在原地打：镜头已经在往侧面绕了，先说话，怪兽下好了再跳进来；自己的画布：过场盖着，划开时对手正好出场
    const ready = async () => { if (B3 && b.pre) { await b.pre; if (!live(b)) return; upgrade3D(); } await openDone(b); };
    if (window.MonTalk && !b.turns) { MonTalk.warm(f.sp, 'greet'); MonTalk.warm(me().sp, 'greet').then(() => live(b) && MonTalk.warm(me().sp, 'hurt')); }
    const hello = () => {
      if (wild) {
        if (b.leg) { msg(b.leg.hello()); return Promise.resolve(); }   // 神兽认得你，不是跳出来的野怪
        msg((b.tag && b.tag.msg ? b.tag.msg : '') + (f.shiny ? hx('b.in.shiny') : '') + (b.tag && b.tag.open ? b.tag.open : hx('b.in.wild', { name: spN(sf), zh: zhOfL(sf) })));
        if (f.shiny) { E.SFX.win(); E.toast(tx('b.in.shinyToast', { name: spN(sf) }), 'gold'); }
        return E.say('Look out! Here comes ' + sf.en + '!');
      }
      // 开场练三下（b.turns）：说话框里写这一场是干什么的（teach/errand.js 给的 tag.msg），代替「X：“Y，该你了！”」
      msg(b.turns && b.tag && b.tag.msg ? b.tag.msg : hx('b.in.foe', { who: b.kind === 'trainer' ? trWho(b.trainer) : bossName(b.z), name: spN(sf) }));
      return E.say("Let's battle! " + sf.en + ', your turn!', undefined, 'm');
    };
    let said = null;
    if (isLive()) said = hello();
    await ready(); if (!live(b)) return;
    $('b-foe').classList.add('appear');
    if (!wild) cue('foe', 'throw');
    if (B3) B3.enter('foe', !wild);
    await (said || hello());
    // 对手应一声。有录音的开口打招呼（头上冒字）：自己这只同时跳出来，落地就能选招，不等它说完（旁白那句「该你了」这时不念，不然会把它盖掉，字还在）。
    // 没有录音的照旧叫一声、叫完再走；下一句会立刻开始朗读，所以只留这么大一个空当，下载慢时照常走。
    // 开场练三下（b.turns）不说：那是课里的一步，紧接着就要玩家开口
    if (!live(b)) return;
    let hi = { ms: 0, spoken: false };
    if (window.MonCry) {
      let late = false;
      hi = await Promise.race([b.turns ? MonCry.play(f.sp, 'cry').then(ms => ({ ms })) : mouth(b, 'foe', 'greet', { ok: () => !late }), sleep(300)]) || hi; late = !hi.ms;
      if (hi.ms && !hi.spoken) await sleep(hi.ms);
    }
    if (!live(b)) return;
    msg(hx('b.go', { name: nm(me()) }));
    cue('me', 'throw');
    if (B3) B3.enter('me', true);
    if (hi.spoken) await sleep(MonTalk.RULE.LAND); else await E.say(nm(me()) + ', your turn!');
    if (!live(b)) return;
    if (b.turns) window.MonCry?.play(me().sp, 'cry'); else mouth(b, 'me', 'greet', { wait: hi.spoken ? MonTalk.RULE.WAIT : 0 });   // 对手还在说：排在它后面；玩家先点了招式就不说了
    menu();
  }

  // ---------- 我方回合：选招式 ----------
  function menu() {
    if (!B) return;
    if (B.turns && B.moves >= B.turns) { win(B, false); return; }   // 练够了（只有新教学的开场给 turns）
    if (B.leg) { B.leg.save(B); if (B.leg.due(B)) { B.leg.go(B); return; } }   // 打到一条线了：先开盾 / 呼唤它，做完再回来选招
    B.turn = 'me'; B.task = null; B.mv = null; glowTurn('me');
    const m = me(), sm = SPECIES[m.sp], f = foe();
    // 睡着 / 冻住：这一回合要先叫醒它
    if (m.st === 'slp' || m.st === 'frz') {
      if (m.st === 'slp') { m.slp = (m.slp || 1) - 1; if (m.slp <= 0) m.st = null; }
      else if (Math.random() < .2) m.st = null;
      if (!m.st) { E.toast(tx('b.selfWake', { icon: m.slp != null ? '☀️ ' : '🔥 ', name: nm(m) })); updHp(); }
      else { wakeTask(); return; }
    }
    const canCatch = B.kind === 'wild' && !B.noCatch && B.foeHp <= stats(f).hp * 0.6;
    const others = B.team.some((u, k) => k !== B.ti && B.hp[u] > 0);
    // 新教学的开场练三下（B.turns）：三下都直接用第一个普通招式，不出挑招式那一屏，也不写「念对英语就出招」——
    // 答题面板上写着「说出来，发动 X」（TEACH.md §2.1 最多 8 屏、自己语言最多 90 个词；tests/teach-opening.test.js 量）
    if (B.turns && !B.pickMv) {
      const k = B.lastMv != null ? B.lastMv : movesOf(m).findIndex(mv => !mv.sup && mv.tier < 2);
      const mv = movesOf(m)[k];
      if (mv && !(mv.tier === 2 && B.energy < 3)) { onMove(k); return; }
    }
    // 进度决定的听选只抽一次，底栏和选招后用同一结果。大招也能选时，先不猜要做哪种题。
    B.byEar = !!(E.teach && E.speakMode() === 'sr' && !mustPick() && E.lvListen && E.lvListen());
    const teachHear = E.teach && (mustPick() || B.byEar), read = teachHear && teMode().deaf;
    if (E.teach) {
      const name = m.nick || label(sm), lang = tx('pk.name.' + (EchoTeach.lang || 'en'));
      msg(hx(B.energy >= 3 || read ? 'b.menu.move' : teachHear ? 'b.menu.hear' : 'b.menu.say', { name, lang }));
    } else msg(hx('b.menu', { name: nm(m) }));
    panel('<div class="moves">' + movesOf(m).map((mv, i) => {
      const lock = mv.tier === 2 && B.energy < 3, nm = mvName(mv), e = mv.sup ? 1 : eff(mv.type, f.sp);
      // 技能卡：属性图标 | 招式名（大）、中文名 · 属性 / 辅助说明、要做什么 | 威力点；角上的牌子：克制 / 较弱；大招金边，没攒够能量是锁着的
      const what = mv.sup ? mv.sup.desc : label(TYPES[mv.type]);
      const small = [zhL({ zh: nm[1], en: nm[0], c: 'move' }) || '', what].filter(Boolean).map(x => E.esc(x)).join(' · ');
      const mark = e > 1 ? '<em class="mv-eff up">' + hx('b.mv.strong') + '</em>' : e < 1 ? '<em class="mv-eff low">' + hx('b.mv.low') + '</em>' : '';
      return '<button class="move' + (mv.tier === 2 ? ' ult' : '') + (mv.sup ? ' sup' : '') + (lock ? ' lock' : '') + (LIGHT[mv.type] ? ' lt' : '') + (mark ? ' eff' : '') + '" style="' + tcs(mv.type) + ';--i:' + i + (lock ? ';--en:' + (B.energy / 3).toFixed(2) : '') + '" data-act="bMove" data-i="' + i + '"' + (lock ? ' disabled' : '') + '>' +
        '<span class="mv-bg" aria-hidden="true">' + TICON[mv.type] + '</span><span class="mv-ico">' + TICON[mv.type] + '</span>' +
        '<span class="mv-tx"><span class="mv-top"><b>' + (E.lang ? mvH(nm) : nm[0]) + '</b></span><small>' + small + '</small><small class="mv-do">' + (lock ? UICO.lock + '<span>' + hx('b.mv.lock') + '</span>' : doHTML(read ? tx('b.pick.read') : teachHear ? '👂 ' + tx('b.pick.short') : TASK(mv.sup || (mv.tier === 2 && E.teach && E.teach.canAsk && !E.teach.canAsk()) ? 1 : mv.tier))) + '</small></span>' +
        (mv.sup ? '' : '<span class="mv-pow" aria-hidden="true">' + [0, 1, 2].map(k => '<i' + (k <= mv.tier ? ' class="on"' : '') + '></i>').join('') + '</span>') + mark + '</button>';
    }).join('') + '</div>' +
      '<div class="b-items">' +
      (B.kind === 'wild' && !B.noCatch ? '<button class="bi catch' + (canCatch ? ' go' : '') + '" data-act="bCatch"' + (canCatch ? '' : ' disabled') + '>' + UICO.ball + '<span>' + noEmo(hx('b.catch')) + (canCatch ? '' : '<small>' + hx('b.catch.weak').replace(/^[\s·]+/, '') + '</small>') + '</span></button>' : '') +
      '<button class="bi" data-act="bSwitch"' + (others ? '' : ' disabled') + '>' + UICO.swap + '<span>' + noEmo(hx('b.switch')) + '</span></button>' +
      '<button class="bi" data-act="bBag">' + UICO.bag + '<span>' + noEmo(hx('b.bag')) + '</span></button></div>', 'menu');
    document.querySelectorAll('#b-panel .move').forEach(c => {
      fitText(c.querySelector('.mv-top b'), 11);
      const w = c.querySelector('small:not(.mv-do)'); if (w) { w.classList.remove('two'); if (!fitText(w, 10)) { w.style.fontSize = w.style.letterSpacing = ''; w.classList.add('two'); } }   // 说明一行放不下就两行
      const d = c.querySelector('.mv-do'); if (!d) return;   // 「要做什么」只占一行：放不下先拿掉前面的小图，再缩一点字
      d.classList.toggle('tight', d.scrollWidth > d.clientWidth + .5); fitText(d, 10);
    });
  }
  const doHTML = s => { const t = noEmo(s), i = s.indexOf(t); return (i > 0 ? '<i aria-hidden="true">' + E.esc(s.slice(0, i).trim()) + '</i>' : '') + '<span>' + E.esc(t) + '</span>'; };
  // 字表里的话前面带着表情的，换成自己画的图标：把表情拿掉
  const noEmo = s => String(s).replace(/^[^\p{L}\p{N}<“"(（]+/u, '');
  // 叫醒睡着 / 冻住的怪兽：大声喊它的名字
  function wakeTask() {
    const m = me(), sm = SPECIES[m.sp], slp = m.st === 'slp';
    B.turn = 'task'; B.tries = 0; B.hinted = false;
    B.task = { kind: 'wake', target: (slp ? 'Wake up, ' : 'Warm up, ') + nm(m) + '!', zh: slp ? '快醒醒！' : '快暖和起来！' };
    const ln = learnL(slp ? 'wake up' : 'warm up', B.z, B.task.target, B.task.zh);   // 别的课：翻好的那句，没有就换成这座岛课程里的一句
    if (ln) Object.assign(B.task, { target: ln.t, zh: '', mean: ln.mean, q: ln.q });
    B.task.g = gentle();
    listenIfDown(B.task);
    taskPanel();
    if (!B.task.listen || !E.teach) msg(hx(slp ? 'b.wake.slp' : 'b.wake.frz', { name: nm(m) }));
  }
  // 战斗里的背包：回复体力、治异常状态，用掉这一回合
  const STATUS_HEAL = { antidote: ['psn'], burnheal: ['brn'], paraheal: ['par'], awakening: ['slp'], iceheal: ['frz'], fullheal: ['psn', 'brn', 'par', 'slp', 'frz'] };
  function battleBag() {
    if (!B || B.turn !== 'me') return;
    const m = me(), canHeal = B.hp[m.uid] > 0 && B.hp[m.uid] < stats(m).hp;
    const ids = ['potion', 'superpotion'].concat(Object.keys(STATUS_HEAL).filter(id => itemCount(id) > 0));
    const rows = ids.map(id => {
      const it = ITEMS[id], n = itemCount(id), ok = n > 0 && (it.heal ? canHeal : STATUS_HEAL[id].includes(m.st));
      return '<div class="ach"><span class="ae">' + it.icon + '</span><div style="flex:1"><b>' + E.esc(label(it)) + (it.key ? '' : ' ×' + n) + '</b><small>' + E.esc(it.desc) + '</small></div><button class="btn small sun" data-act="bUse" data-id="' + id + '"' + (ok ? '' : ' disabled') + '>' + hx('b.use') + '</button></div>';
    }).join('');
    E.openModal('<h2>' + hx('b.bbag.t') + '</h2><p>' + hx('b.bbag.p', { name: nm(m), hp: Math.max(0, Math.round(B.hp[m.uid])), max: stats(m).hp, st: m.st ? ' · ' + label(STATUS[m.st]) : '' }) + '</p>' + rows + '<button class="btn ghost wide" data-act="close">' + hx('b.back') + '</button>');
  }
  // 换怪兽：换上来的怪兽会挨对手这一回合的攻击
  function switchSheet() {
    if (!B || B.turn !== 'me') return;
    const rows = B.team.map((u, k) => {
      if (k === B.ti) return '';
      const mon = byUid(u), s = SPECIES[mon.sp], hp = Math.max(0, Math.round(B.hp[u]));
      return '<div class="mrow"><span class="mrow-svg">' + svg(mon.sp) + '</span><div class="mrow-i"><b>' + spH(s) + '</b> <small>Lv ' + mon.lv + '</small><div class="chips">' + chips(mon.sp) + (mon.st ? '<span class="st-chip" style="--sc:' + STATUS[mon.st].color + '">' + E.esc(label(STATUS[mon.st])) + '</span>' : '') + '</div><small>' + hx('b.hpOf', { hp, max: stats(mon).hp }) + '</small></div><div class="mrow-b"><button class="btn small sun" data-act="bSwitchTo" data-k="' + k + '"' + (hp > 0 ? '' : ' disabled') + '>' + hx('b.sw.go') + '</button></div></div>';
    }).join('');
    // pick-grid：竖屏不起作用（照常一行一只），横屏排成三列小卡片，点整张卡片就换上场
    E.openModal('<h2>' + hx('b.sw.t') + '</h2><p>' + hx('b.sw.p') + '</p><div class="pick-grid">' + rows + '</div><button class="btn ghost wide" data-act="close">' + hx('b.back') + '</button>');
  }
  function doSwitch(k) {
    if (!B || B.turn !== 'me' || k === B.ti || !(B.hp[B.team[k]] > 0)) return;
    E.closeModal();
    const b = B;
    B.turn = 'busy';
    round(b, Object.assign(async () => {
      const old = SPECIES[me().sp];
      cue('me', 'command');
      msg(hx('b.rest', { name: spN(old) }));
      E.say(old.en + ', take a rest!');
      await Promise.all([sleep(700), prep([spOf(byUid(B.team[k]))])]);
      if (!live(b)) return;
      B.ti = k; B.used.add(B.team[k]); B.stg.me = newStages(); B.conf.me = 0;
      B.enter = 'me';
      renderBattle();
      const n = SPECIES[me().sp];
      msg(hx('b.go', { name: spN(n) }));
      $('b-me').classList.add('appear');
      cue('me', 'throw');
      if (B3) B3.enter('me', true);
      await E.say(n.en + ', your turn!');
      if (live(b)) window.MonCry?.play(n.id, 'cry');
    }, { priority: true }));
  }

  // 这一题出什么：先挑今天到期的复习题（同一场不重复），再挑课本正在学的单元里没学过的，最后随机（game.js 的 revPick）
  // kind：'word' / 'sent' / 'dlg'；返回 { q: 存进复习本的题, it: 题目内容, d: 挑干扰项用的小岛 / 单元 }
  // 新手照顾（game.js 的「🤝 新手照顾」，四门课一样）：开着时出题先出学过的（E.revPick），opt 是防守用的 { def } / { teach }
  const gentle = () => !!(E.gentle && E.gentle());
  // 先教再考（game.js 同名的那一段；新手照顾开着时也算开）：没学过的（题目带 fresh → t.nw）先亮着教一遍
  const meet = () => !!(E.meet && E.meet());
  const SOFT = { soft: true };   // 防守出题：有学过的先考学过的
  // 新教学：这几个字有没有录音（E.teach.sounds）。藏着字、只靠听的题没有录音就把字亮出来，也不把要说的换成听
  const teMode = () => E.teach && window.EchoTeach && EchoTeach.mode ? EchoTeach.mode() : {};
  const heard = s => !teMode().deaf && (!E.teach || !E.teach.sounds || E.teach.sounds(s));
  const muted = () => !!(E.teach && E.teach.mute && E.teach.mute());   // 玩家选了「现在不能说」：自评和识别都直接听选
  const mustPick = () => muted() || E.speakMode() === 'sr' && ((E.aiDown && E.aiDown()) || (E.teach && navigator.onLine === false && !(E.localSR && E.localSR())));
  function pickQ(kind, opt) {
    if (E.revPick) return E.revPick(kind, B.z, B.usedQ, opt || (E.teach && (mustPick() || B.byEar) ? { ear: true } : undefined));   // 新教学、这会儿打不了分（一定会改成听）：只出有录音的
    const sr = E.src ? E.src(B.z) : { w: B.z, d: E.W[B.z] }, L = kind === 'word' ? sr.d.words : kind === 'sent' ? sr.d.sents : sr.d.dlgs, k = rnd(L.length);
    return { q: { kind, w: sr.w, i: k }, it: L[k], d: sr.d };
  }
  // 技能任务：说单词 / 念句子 / 对话大招 / 辅助招式 / 收服咒语 / 叫醒
  // 句子和大招按这道题的掌握程度撤提示（E.fadeOf：0 看着念、1 只给首字母、2 凭记忆说）；
  // blind：不看字念（掌握了自动是，或者自己点「🔥 不看字念」），中招念对伤害 ×1.5
  function onMove(i) {
    if (!B || B.turn !== 'me') return;
    const mv = movesOf(me())[i];
    if (!mv || (mv.tier === 2 && B.energy < 3)) return;
    sfxCue('select');
    if (B.turns) { B.moves++; B.lastMv = i; B.pickMv = false; }
    B.mv = mv; B.move = mv.tier; B.tries = 0; B.hinted = false; B.blind = false; B.turn = 'task';
    if (mv.tier === 0 && !mv.sup) { const p = pickQ('word'), it = p.it; B.task = { kind: 'word', q: p.q, d: p.d, it, target: it[0], zh: it[1], em: it[2], nw: !!p.fresh }; }
    else if (mv.tier === 1 || mv.sup) { const p = pickQ('sent'), it = p.it; B.task = { kind: 'sent', q: p.q, d: p.d, it, target: it[0], zh: it[1], nw: !!p.fresh }; }
    else {   // 新教学：教过的里还没有一句能单独问的，桥给的是一句要说的（q.kind 不是 'dlg'），大招就念它；不拿没教过的来问
      const p = pickQ('dlg'), it = p.it, k = p.q.kind;
      B.task = k === 'sent' || k === 'word' ? { kind: k, q: p.q, d: p.d, it, target: it[0], zh: it[1], em: it[2], nw: !!p.fresh } : { kind: 'ult', q: p.q, prompt: it[0], target: it[1], opts: shuffle([{ c: true, t: it[1] }, ...it[2].map(t => ({ t }))]) };
    }
    const t = B.task;
    if ((E.lang || E.teach) && (t.kind === 'word' || t.kind === 'sent')) t.mean = E.teach && t.it ? E.meanOf(t.it) : E.meanText(t.target);   // 别的课、新教学（E.teach）：咒语下面的意思（英语界面给英文意思）；新教学跟着这一题自己带的意思走
    // 新手照顾（t.g）：单词小招也按学过几次撤提示——没学过 / 刚学的整个词亮着跟着念（0）、只给首字母（1）、看图凭记忆说（2）；不开的一律是 2
    // 先教再考（t.mt，不开新手照顾的人）：没学过的词第一次出来也是亮着跟着念（0），学过了就是 2
    t.g = gentle(); t.mt = t.g || meet();
    t.fade = t.kind === 'word' ? (E.wordFade ? E.wordFade(t.q) : 2) : E.fadeOf ? Math.min(2, E.fadeOf(t.q)) : 0;
    if (t.kind === 'sent' && t.fade >= 2 && canBlind()) B.blind = true;
    // 大招：掌握了以后先只播问题，凭记忆回答；说错一次（或者自己点「看选项」）才亮出选项，亮出来就不能暴击（只在 AI 打分时，自评要点选项）
    t.hid = t.kind === 'ult' && t.fade >= 1 && E.speakMode() === 'sr';
    // 按能力走的入门 / 初级（game.js 的 lvListen，levels.js 的 kinds）：单词、句子的招式有几成换成「听一听、点出来」，点对了照常出招
    // 新手照顾：还没学过的那条不换成听音选（先亮着教一遍、跟着念）
    if (!listenIfDown(t) && E.speakMode() === 'sr' && (t.kind === 'word' || t.kind === 'sent') && !(t.nw || (t.g && E.metN && !E.metN(t.q))) && (E.teach && !B.turns ? B.byEar : heard(t.target) && E.lvListen && E.lvListen())) {
      t.listen = true; t.lv = true; B.blind = false; B.hinted = true; t.lopts = listenOpts(t);
    }
    taskPanel();
  }
  // 新手照顾：两次没念准 / 没听清——这一招不落空，改成「听一听、点出来」（点对了照常出招，不能暴击；复习本里按带提示记，不算开口说对）
  function toListen(t) {
    if (!t || !t.g || t.listen || t.fb || E.speakMode() !== 'sr') return false;
    const opts = t.kind === 'ult' ? t.opts : listenOpts(t);
    if (!opts || opts.length < 2) return false;
    t.listen = true; t.lv = true; t.fb = true; t.lopts = opts; B.blind = false; B.hinted = true;
    B.turn = 'task';
    taskPanel();
    return true;
  }
  // ---------- AI 打分用不了时：这一回合改成听音选招（家长 2026-10-07，评估第 3 条）----------
  // 没网 / 额度用完 / 没密钥（E.aiDown）：放一遍读音（大招放对手的问题），从 4 个里点出听到的那句（大招点出正确的回答）。
  // 点对了照常出招，但不能暴击（算带提示）；点错了这一招落空。复习本里不升格
  function listenIfDown(t) {
    if (!mustPick()) return false;
    if (muted()) t.mute = t.lv = true;   // 玩家选了不能说：按听力练习记
    t.listen = true; B.blind = false; B.hinted = true;
    t.eng = !!(E.engDown && E.engDown());   // 手机的识别引擎出错换来的：说法不一样（不说「AI」「联网」）
    t.lopts = t.kind === 'ult' ? t.opts : listenOpts(t);
    return true;
  }
  function listenOpts(t) {
    if (E.teach && (t.kind === 'word' || t.kind === 'sent') && t.d && t.mean) return meanOpts(t);
    let pool = [];
    if ((t.kind === 'word' || t.kind === 'sent') && t.d) pool = (t.kind === 'word' ? t.d.words : t.d.sents).map(x => x[0]);
    else if (E.lang && (t.kind === 'catch' || t.kind === 'wake')) pool = ((E.W[B.z] || E.W[0]).sents || []).map(x => x[0]);   // 别的课：同一座岛课程里的句子
    else if (t.kind === 'catch') pool = CATCH_LINES.slice();
    else if (t.kind === 'wake') { const n = nm(me()); pool = ['Wake up, ' + n + '!', 'Warm up, ' + n + '!', n + ', your turn!', n + ', take a rest!']; }
    if (E.teach && (t.kind === 'catch' || t.kind === 'wake') && E.src) pool = E.src(B.z).d.sents.map(x => x[0]);   // 新教学：教过的句子
    const others = shuffle([...new Set(pool.filter(x => x && x.toLowerCase() !== t.target.toLowerCase()))]).slice(0, 3);
    return shuffle([{ c: true, t: t.target }].concat(others.map(x => ({ t: x }))));
  }
  // 新教学（TEACH.md §11）：听的题选的是意思（o.m），干扰项从同一包里挑意思不一样的；凑不够两个就照老办法选听到的那句
  function meanOpts(t) {
    const L = (t.kind === 'word' ? t.d.words : t.d.sents).concat(t.kind === 'word' ? t.d.sents : t.d.words), seen = new Set([t.mean]), others = [];
    shuffle(L).forEach(x => { const m = E.meanOf(x); if (m && !seen.has(m) && x[0] !== t.target && others.length < 3) { seen.add(m); others.push(m); } });
    if (others.length < 2) { const tm = t.mean; t.mean = null; const o = listenOpts(t); t.mean = tm; return o; }
    return shuffle([{ c: true, t: t.mean, m: 1 }].concat(others.map(x => ({ t: x, m: 1 }))));
  }
  function listenPick(i) {
    if (!B || B.turn !== 'task' || !B.task || !B.task.listen) return;
    const t = B.task, o = t.lopts[i]; if (!o) return;
    const read = E.teach && t.seen;
    if (E.teach && t.q) t.q.skill = read ? 'read' : 'hear';
    const ci = t.lopts.findIndex(x => x.c);
    document.querySelectorAll('#b-panel .opt').forEach((b, k) => b.classList.add(k === ci ? 'right' : k === i ? 'wrong' : 'dim'));
    const L = E.dayLog && E.dayLog(); if (L && !read) L.aiListen = (L.aiListen || 0) + 1;
    if (o.c) reveal(70, '', () => finishTask(70, false));
    else reveal(0, read ? '' : t.target, () => finishTask(0, false, tx(read ? 'b.why.pick' : 'b.why.listen')));
    // 开场练三下：「这回合不能暴击」是老对战的规则，刚开始的人看不懂，只说听对了
    const h = $('b-hint'); if (h) h.textContent = read ? tx(o.c ? 'b.read.ok' : 'b.read.wrong') : o.c ? (B && B.turns && E.teach ? E.teach.t('br.l.ok') : tx('b.l.right')) : tx('b.l.wrong');
  }
  // 「🔥 不看字念」只给攻击的中招（辅助招式没有伤害）
  const canBlind = () => !E.teach && !!(B && B.mv && !B.mv.sup && B.mv.tier === 1);   // 新教学没有这个按钮：力量跟着提示走（myAttack）
  function onCatch(ball) {
    if (!B || B.turn !== 'me' || B.kind !== 'wild') return;
    const nb = itemCount('ball'), ns = itemCount('superball');
    if (nb + ns <= 0) { E.toast(tx('b.noBalls')); return; }
    if (!ball && nb > 0 && ns > 0) {
      E.openModal('<h2>' + hx('b.ball.t') + '</h2><div class="row"><button class="btn sun" data-act="bCatch" data-ball="ball">' + hx('b.ball.n', { n: nb }) + '</button><button class="btn" data-act="bCatch" data-ball="superball">' + hx('b.ball.s', { n: ns }) + '</button></div><button class="btn ghost wide" data-act="close">' + hx('b.back') + '</button>');
      return;
    }
    E.closeModal();
    B.ball = ball || (nb > 0 ? 'ball' : 'superball');
    B.turn = 'task'; B.tries = 0; B.hinted = false;
    B.task = { kind: 'catch', target: pick(CATCH_LINES) };
    const ln = learnL('catch:' + B.task.target, B.z, B.task.target);   // 别的课：翻好的那句，没有就换成这座岛课程里的一句（还是随机挑四句里的一句的样子）
    if (ln) Object.assign(B.task, { target: ln.t, mean: ln.mean, q: ln.q });
    B.task.g = gentle();
    listenIfDown(B.task);
    taskPanel();
  }
  // 要听的那句字是藏着的（大招的问题、听音选招、对手的咒语）：念一遍；一点声音都放不出来就把字亮出来（game.js 的 orShow），别让人看不见也听不见
  const hearOr = (text, rate, g, show) => {
    const play = E.orShow ? E.orShow(() => E.say(text, rate, g), show) : E.say(text, rate, g);
    if (!E.teach) return play;
    // 第一遍响完或亮出原文以后再让人选。重播时只认最后一次，别让上一遍提前解锁。
    const opts = document.querySelectorAll('#b-panel .t-listen .opt, #b-panel .def .opt');
    opts.forEach(b => { if (!b._ready) { b._play = play; b.disabled = true; } });
    return Promise.resolve(play).finally(() => opts.forEach(b => { if (b._play === play) { b.disabled = false; b._ready = true; } }));
  };
  const askSay = (text, rate, g) => { const t = B.task; return hearOr(text, rate, g, () => askShow(t)); };
  const askLine = t => (t.kind === 'ult' ? '<div class="say-row t-q"><span class="hidden-line" id="b-q">' : '<div class="say-text" id="b-say">') + (E.lang ? E.ruby(t.kind === 'ult' ? t.prompt : t.target) : E.esc(t.kind === 'ult' ? t.prompt : t.target)) + (t.kind === 'ult' ? '</span></div>' : '</div>');
  function askShow(t) {
    if (!B || B.task !== t || !(t.listen || t.kind === 'ult')) return;
    t.seen = true;   // 面板重画（大招改成听一听、点出来）也亮着
    const q = $('b-q'), m = document.querySelector('#b-panel .t-main');
    if (q) q.classList.remove('blur');
    else if (m && !$('b-say')) m.insertAdjacentHTML('afterbegin', askLine(t));
    if (!E.teach || !m || B.turn !== 'task') return;
    const h = document.querySelector('#b-panel .task-h'), sp = document.querySelector('#b-panel .spk');
    if (sp) sp.remove();
    if (h) h.textContent = tx(!t.listen ? 'b.read.say' : t.kind === 'ult' ? 'b.read.answer' : t.lopts.some(o => o.m) ? 'b.read.mean' : 'b.read.same');
    if (t.listen) msg(hx(t.kind === 'catch' ? 'b.tip.catch' : 'b.g.fb.foot', { name: spN(SPECIES[foe().sp]) }));
  }
  function defShow(d) {
    if (!B || B.def !== d || d.done) return;
    if (E.teach) {
      d.read = true;
      document.querySelector('#b-panel .def .task-h').textContent = tx(d.byEn ? 'b.read.same' : 'b.read.mean');
      msg(hx('b.read.block'));
    }
    const o = !$('b-defw') && document.querySelector('#b-panel .def .opts');
    if (o) o.insertAdjacentHTML('beforebegin', '<div class="def-word"><div class="say-text" id="b-defw">' + (E.lang ? E.ruby(d.spell) : E.esc(d.spell)) + '</div></div>');
  }
  // 面板的样子（从上到下）：做什么 .task-h → 图 + 词 / 句子 + 意思 .t-main → 一排三个圆按钮 .t-ctl（换个技能 | 话筒 | 听示范 / 提示）→ 提示 .mic-hint、听到的 .heard
  // .t-main 放不下时自己滚（最后的办法），话筒那一排一直在
  const capBtn = (cls, act, ico, cap, aria, extra) => '<button class="t-btn ' + cls + '" data-act="' + act + '"' + (extra || '') + (aria ? ' aria-label="' + aria + '" title="' + aria + '"' : '') + '><i>' + ico + '</i><span>' + cap + '</span></button>';
  const noTag = s => String(s).replace(/<[^>]+>/g, '');
  function taskPanel() {
    // rb：显示要学的那句话（别的课标读音；英语课就是 esc）
    const t = B.task, sr = E.speakMode() === 'sr', mv = B.mv ? mvName(B.mv) : ['', ''], esc = E.esc, rb = s => (E.lang ? E.ruby(s) : esc(s));
    const tint = ' style="' + (B.mv && t.kind !== 'catch' && t.kind !== 'wake' ? tcs(B.mv.type) : t.kind === 'wake' ? tcs('psychic') : '--tc:#7a52d8;--t2:#ffe08a') + '"';   // 面板染上这一招的属性色
    const wm = '<span class="t-wm" aria-hidden="true">' + (t.kind === 'catch' ? UICO.ball : TICON[B.mv && t.kind !== 'wake' ? B.mv.type : 'psychic']) + '</span>';   // 面板底纹：这一招的属性图标
    // 开场练三下（B.turns）：只练今天那几句，没有「换个技能」
    const back = t.kind === 'wake' || B.turns ? '<span class="t-gap"></span>' : capBtn('back', 'bBack', UICO.back, hx('b.back.move'));
    const nocrit = B.turns ? '' : '<small>' + hx('b.nocrit') + '</small>';   // 练三下没有暴击，提示按钮下面不写「不能暴击」
    const hear = (act, k) => capBtn('hear', act, E.SPK, hx(k), hx(k));
    let head, body = '', side = '', cols = '';   // cols：横屏分两栏（左边选项、右边话筒）
    if (t.listen) {   // AI 打分用不了：听音选招（不能暴击）
      const ult = t.kind === 'ult';
      const I = window.EchoI18n;
      head = E.teach && !ult && t.lopts.some(o => o.m) ? esc(E.teach.t('br.l', { mv: E.lang ? mvN(mv) : mv[0] }))   // 新教学：听一听，点出意思（招式名和招式按钮上一样，用这门课的写法）
        : E.teach ? hx(ult ? 'b.pick.reply' : 'b.pick.byEar')
        : t.fb ? hx(ult ? 'b.g.fb.ult' : 'b.g.fb')   // 新手照顾：两次没念准，这一招改成听
        : t.lv && I ? I.h('place.b.listen.' + t.kind, { mv: mvN(mv) })   // 按能力换成听音选的回合：不是 AI 出了问题，说法不一样
        : hx(t.eng ? 'b.l.eng' : 'b.l.down') + (ult ? hx('b.l.ult') : hx(t.kind === 'word' ? 'b.l.word' : 'b.l.sent')) + (B.mv && !B.mv.sup && t.kind !== 'catch' && t.kind !== 'wake' ? hx('b.l.use', { mv: mvN(mv) }) : '');
      body = (t.em ? '<div class="say-emoji">' + t.em + '</div>' : '') +
        '<div class="opts list b-listen">' + t.lopts.map((o, k) => '<button class="opt' + (o.m ? '' : ' en') + '" data-act="bLOpt" data-i="' + k + '"><span class="o-t">' + (o.m ? esc(o.t) : rb(o.t)) + '</span></button>').join('') + '</div>';
      panel('<div class="task t-listen cols"' + tint + '>' + wm + '<div class="task-h">' + head + '</div><div class="t-main">' + body + '</div><div class="task-foot"><div class="t-ctl">' + back +
        '<button class="spk" data-act="' + (ult ? 'bHearQ' : 'bHear') + '" aria-label="' + hx(ult ? 'b.hearQ' : 'b.hearAgain') + '">' + E.SPK + '</button><span class="t-gap"></span></div>' +
        '<div class="mic-hint" id="b-hint">' + (t.fb ? hx('b.g.fb.foot') : t.lv && I ? I.h('place.b.listen.foot') : E.teach ? '' : hx(t.eng ? 'b.l.owe.eng' : 'b.l.owe')) + '</div></div></div>', 'task');   // 新教学：不提联网、不提复习（改成听多半是还没同意、手机没有本机识别，不是没网）
      if (E.teach && (t.seen || !heard(ult ? t.prompt : t.target))) { askShow(t); return; }
      if (t.kind !== 'wake' || E.teach) msg(t.kind === 'catch' ? hx('b.l.catch', { name: spN(SPECIES[foe().sp]) }) : hx('b.l.hit'));
      if (t.seen) askShow(t);
      if (ult) askSay(t.prompt, undefined, 'm'); else askSay(t.target, 0.9);
      return;
    }
    // 英文下面的中文意思（中文界面才有；英语界面英文本身就是要学的内容）。别的课：t.mean 是课程内容在界面语言里的意思（英语界面也有）
    const zhLine = () => { const g = t.mean !== undefined ? t.mean : gloss({ zh: t.zh }); return g ? '<div class="say-zh">' + esc(g) + '</div>' : ''; };
    const sayT = h => '<div class="say-text" id="b-say">' + h + '</div>', full = () => sayT(E.wordsHTML(t.target));
    const mask = s => '<div class="say-text mask" id="b-say">' + esc(s) + '</div>';
    const pic = t.em && t.kind === 'word' ? '<div class="say-emoji">' + t.em + '</div>' : '';
    // 提示（看 / 听一下答案，这次就不能暴击了）：整句话在按钮的说明里，按钮下面写短的
    const hint = k => capBtn('hint', 'bHint', '💡', hx('b.hint.s') + nocrit, noEmo(noTag(hx(k))));
    // 新手照顾：这一题整句 / 整个词亮着（没学过、刚学的）——先自动念一遍，跟着念
    let teach = false;
    if (t.kind === 'word' && t.fade < 2) {
      const lv = B.hinted ? 0 : t.fade;
      teach = !lv;
      head = E.teach && lv ? esc(E.teach.t('br.t.cue', { mv: E.lang ? mvN(mv) : mv[0] })) : hx(lv ? 'b.g.cue' : t.nw ? 'b.n.word' : 'b.g.word', { mv: mvN(mv) });
      body = pic + (lv ? zhLine() + mask(E.cueText(t.target, 1)) : full() + zhLine());
      side = lv ? hint('b.hint.hear') : hear('bHear', 'b.hearModel');
    } else if (t.kind === 'word') {
      head = E.teach ? esc(E.teach.t(t.em ? 'br.t.pic' : 'br.t.say', { mv: E.lang ? mvN(mv) : mv[0] })) : hx('b.t.word', { mv: mvN(mv) });   // 新教学：没有图的词写「说出来」；招式名和「X 使用了 Y」一样用这门课的写法
      body = pic + zhLine() + mask(E.lang ? E.cueText(t.target, 2) : t.target.replace(/[a-z]/gi, '_'));
      side = hint('b.hint.hear');
    } else if (t.kind === 'sent') {
      const lv = B.hinted ? 0 : B.blind ? 2 : t.fade || 0;
      const blindBtn = canBlind() && !B.blind && !B.hinted ? '<button class="t-chip" data-act="bBlind">' + hx('b.blind') + '</button>' : '';
      teach = (!!t.g || !!t.nw) && !lv;
      head = hx(lv >= 2 ? 'b.t.mem' : lv === 1 ? 'b.t.cue' : t.nw && teach ? 'b.n.sent' : 'b.t.sent', { mv: mvN(mv) }) + (B.blind ? hx('b.t.blindOn') : '');
      body = (lv ? zhLine() + mask(E.cueText(t.target, lv)) : full() + zhLine()) + blindBtn;
      side = lv ? hint('b.hint.see') : hear('bHear', 'b.hearModel');
    } else if (t.kind === 'ult') {
      const hid = t.hid && sr && !t.shown;   // 自评模式要点选项：不藏
      head = hx(hid ? 'b.t.ult.mem' : sr ? 'b.t.ult.sr' : 'b.t.ult.self', { mv: mvN(mv) });
      body = '<div class="say-row t-q"><button class="spk mini" data-act="bHearQ" aria-label="' + hx('b.hearAgain') + '">' + E.SPK + '</button><span class="hidden-line' + (heard(t.prompt) ? ' blur' : '') + '" id="b-q">' + rb(t.prompt) + '</span></div>' +
        '<div class="opts list" id="b-opts"' + (hid ? ' hidden' : '') + '>' + t.opts.map((o, k) => '<button class="opt en" data-act="bOpt" data-i="' + k + '"><span class="o-t">' + rb(o.t) + '</span></button>').join('') + '</div>';
      cols = hid ? '' : ' cols';
      side = hid ? capBtn('hint', 'bShowOpts', '👀', hx('b.opts.s') + nocrit, noEmo(noTag(hx('b.showOpts'))), ' id="b-show"') : sr ? '<small class="tip t-gap">' + hx('b.optHear') + '</small>' : '<span class="t-gap"></span>';
    } else if (t.kind === 'wake') {
      head = hx('b.t.wake');
      body = full() + zhLine();
      side = hear('bHear', 'b.hearModel');
    } else {
      head = hx('b.t.catch');
      body = full() + (t.mean ? zhLine() : '');
      side = hear('bHear', 'b.hearModel');
    }
    if (t.g && (t.kind === 'catch' || t.kind === 'wake')) teach = true;
    if (E.teach && teach && (t.kind === 'word' || t.kind === 'sent')) head = esc(E.teach.t('br.t.say', { mv: mvN(mv) }));
    if (E.teach && t.kind !== 'ult' && !heard(t.target) && side.includes('bHear')) side = '<span class="t-gap"></span>';
    const rate = '<div class="rate"><button class="btn coral" data-act="bRate" data-v="0">' + hx('b.rate.0') + '</button><button class="btn sun" data-act="bRate" data-v="1">' + hx('b.rate.1') + '</button><button class="btn leaf" data-act="bRate" data-v="2">' + hx('b.rate.2') + '</button></div>';
    // 字越长越小一号（句子要在小手机上一眼看完）；日文、中文一个字算两个字母宽
    const n = t.kind === 'ult' ? 0 : [...t.target].reduce((a, c) => a + (c > '\u2e80' ? 1.9 : 1), 0), len = n > 60 ? ' xl' : n > 34 ? ' lg' : n > 16 ? ' md' : '';
    // 话筒 / 提示 / 打分按钮放在一起（task-foot）：题目再长也看得见
    panel('<div class="task t-' + t.kind + (teach ? ' teach' : '') + len + cols + '"' + tint + '>' + wm + '<div class="task-h">' + head + '</div><div class="t-main">' + body + '</div><div class="task-foot">' +
      (sr ? '<div class="t-ctl">' + back + '<button class="mic" id="b-mic" data-act="bMic" aria-label="' + hx('b.mic.start') + '">' + E.MIC + '</button>' + side + '</div><div class="mic-hint" id="b-hint">' + hx(teach && !E.teach ? 'b.g.read' : 'b.mic.read') + '</div><div class="heard" id="b-heard"></div>'
        : '<div class="mic-hint" id="b-hint">' + hx(t.kind === 'ult' ? 'b.self.ult' : 'b.self.rate') + '</div><div id="b-rate"' + (t.kind === 'ult' ? ' hidden' : '') + '>' + rate + '</div><div class="t-ctl two">' + back + side + '</div>') +
      '</div></div>', 'task');
    const mk = t.kind === 'word' && document.querySelector('#b-panel .say-text.mask');   // 单词的空格横线尽量排在一行里
    if (mk) { mk.classList.add('one'); if (!fitText(mk, 13)) { mk.classList.remove('one'); mk.style.fontSize = '18px'; mk.style.letterSpacing = ''; } }
    if (t.kind !== 'wake') msg(t.kind === 'catch' ? hx('b.tip.catch', { name: spN(SPECIES[foe().sp]) }) : B.mv && B.mv.sup ? hx('b.tip.sup') : hx('b.tip.hit'));
    if (t.kind === 'ult') { if (t.seen || !heard(t.prompt)) askShow(t); else askSay(t.prompt, undefined, 'm'); }
    // 新手照顾：亮着教的那一题先念一遍示范（只念一次，面板重画不再念；一点话筒朗读就停，recognize 管）
    else if (teach && sr && !t.said && heard(t.target)) { t.said = true; E.say(t.target, 0.9); }
  }
  async function onMic() {
    if (!B || B.turn !== 'task') return;
    if (E.RT.listening) { E.stopListening(); return; }
    const b = B, t = B.task, m = $('b-mic');
    m.classList.add('on'); m.innerHTML = E.STOP;
    $('b-hint').textContent = tx('b.mic.listen');
    const res = await E.recognize(x => { if (!live(b) || b.task !== t) return; const h = $('b-heard'); if (h) h.textContent = x; }, t.kind === 'ult' ? t.opts.map(o => o.t) : [t.target]);
    if (!live(b) || b.task !== t) return;
    m.classList.remove('on'); m.innerHTML = E.MIC;
    if (res.err && E.FATAL.includes(res.err)) {
      E.RT.srBroken = true;
      if (res.err === 'not-allowed' || res.err === 'audio-capture') E.RT.noRec = true;
      E.toast(tx('b.noSr'));
      taskPanel();
      return;
    }
    if (!res.alts.length) {
      // 没听清算一次尝试：第 3 次还没听清，这一招就落空（不卡在这一回合）
      if (res.fail === 'unheard' || !E.failHint) {
        t.miss = (t.miss || 0) + 1;
        if (t.g && t.miss >= 2 && toListen(t)) return;   // 新手照顾：两次没听清，这一招改成听一听、点出来
        if (t.miss >= 3) { reveal(0, t.target, () => finishTask(0, true, tx('b.why.unheard'))); return; }
        $('b-hint').textContent = (E.failHint ? E.failHint(res) : tx('b.mic.closer')) + tx('b.mic.try', { n: t.miss + 1 });
        return;
      }
      // 没网 / 额度 / 没密钥：连着用不了就把这一回合改成听音选招
      if (listenIfDown(t)) { taskPanel(); if (!E.teach) E.toast(res.fail === 'engine' ? E.failHint(res) : tx('b.l.toast')); return; }
      const h = E.failHint(res); if (h) $('b-hint').textContent = h;
      return;
    }
    if (E.practiceLine) E.practiceLine();
    if (t.kind === 'ult') {
      const sc = t.opts.map(o => E.bestScore(o.t, res.alts));
      let bi = 0; sc.forEach((s, k) => { if (s.score > sc[bi].score) bi = k; });
      $('b-heard').textContent = tx('b.heard', { t: sc[bi].heard });
      const ci = t.opts.findIndex(o => o.c);
      if (t.opts[bi].c && sc[bi].score >= 45) { markOpts(bi); reveal(sc[bi].score, '', () => finishTask(sc[bi].score, true)); }
      else if (!t.opts[bi].c && sc[bi].score >= 60) { markOpts(ci, bi); reveal(0, t.target, () => finishTask(0, true, tx('b.why.wrong'))); }
      else if (B.tries < 1) {
        B.tries++; B.hinted = true;
        const was = showOpts(true);   // 凭记忆没说对：亮出选项再给一次机会
        $('b-hint').textContent = tx(was ? 'b.ult.retry1' : 'b.ult.retry2');
      }
      else if (toListen(t)) return;   // 新手照顾：改成点出正确的回答
      else { markOpts(ci); reveal(0, t.target, () => finishTask(0, true)); }
      return;
    }
    const r = E.bestScore(t.target, res.alts);
    $('b-heard').textContent = tx('b.heard', { t: r.heard });
    if (r.score < 90 && E.aiTip) E.aiTip(t.target, r.heard, $('b-heard'));
    const say = $('b-say');
    if (say) {
      if (say.classList.contains('mask')) { say.classList.remove('mask'); say.innerHTML = E.wordsHTML(t.target); }
      say.querySelectorAll('.w').forEach((w, k) => { w.classList.toggle('ok', !!r.marks[k]); w.classList.toggle('miss', !r.marks[k]); });
    }
    // 第二次机会：答案已经亮出来了（单词题还会念一遍），跟着念对了也只算普通命中，不能暴击
    // 新手照顾（t.g）：不到 55 分（打不中 / 只擦过）都再给一次，示范再念一遍；第二次还不到，这一招改成听一听、点出来（toListen）
    if (r.score < (t.g ? 55 : 30) && B.tries < 1) {
      B.tries++; B.hinted = true;
      $('b-hint').textContent = tx(E.teach ? 'b.read.retry' : t.g ? 'b.g.retry' : 'b.retry', { n: r.score, nc: B.mv && !B.mv.sup && t.kind !== 'catch' ? tx('b.retry.nc') : '' });
      if ((t.kind === 'word' || t.g) && heard(t.target)) E.say(t.target, t.g ? 0.9 : undefined);
      return;
    }
    if (r.score < 55 && toListen(t)) return;
    reveal(r.score, t.target, () => finishTask(r.score, true));
  }
  // 出招前先停一下：亮出答案（念到的词绿、没念到的红），没念好的再放一遍标准读音——
  // 不然面板马上换成战斗画面，孩子看不到正确答案，像是「技能直接放了」
  async function reveal(score, target, done) {
    const b = B, t = B.task, h = $('b-hint'), t0 = Date.now();
    B.turn = 'show';
    shout(t, score, E.speakMode() === 'sr');
    document.querySelectorAll('#b-panel [data-act=bHint], #b-panel [data-act=bBack], #b-panel [data-act=bBlind], #b-panel [data-act=bShowOpts]').forEach(x => { x.style.visibility = 'hidden'; });
    if (h && !t.listen) h.textContent = tx(score >= 85 ? 'b.rev.good' : E.teach ? score >= 55 ? 'b.fx.good' : 'b.read.wrong' : 'b.rev.hear');
    if (score < 85 && target && heard(target)) { await Promise.race([E.say(target), sleep(5000)]); await sleep(400); }
    await sleep(Math.max(0, (score >= 85 ? 700 : 1500) - (Date.now() - t0)));
    if (live(b) && B.task === t && B.turn === 'show') done();
  }
  function markOpts(ri, wi) {
    showOpts(false);
    document.querySelectorAll('#b-panel .opt').forEach((b, k) => b.classList.add(k === ri ? 'right' : k === wi ? 'wrong' : 'dim'));
    const q = $('b-q'); if (q) q.classList.remove('blur');
  }
  // 大招的选项亮出来；early：还没答完就亮出来了（算看了答案）。返回 true 表示原来是藏着的
  function showOpts(early) {
    const o = $('b-opts'), s = $('b-show');
    if (s) s.remove();
    if (!o || !o.hidden) return false;
    o.hidden = false;
    const k = o.closest('.task'); if (k) k.classList.add('cols');
    if (early && B && B.task) B.task.shown = true;
    return true;
  }
  function onOpt(i) {
    if (!B || B.turn !== 'task' || B.task.kind !== 'ult') return;
    const t = B.task;
    if (E.speakMode() === 'sr') { E.say(t.opts[i].t); return; }
    if (t.picked) return;
    if (t.opts[i].c) {
      t.picked = true; markOpts(i);
      $('b-hint').textContent = tx('b.self.picked');
      $('b-rate').hidden = false;
      E.say(t.opts[i].t);
    } else {
      markOpts(t.opts.findIndex(o => o.c), i);
      finishTask(0, false, tx('b.why.pick'));
    }
  }
  function onRate(v) {
    if (!B || B.turn !== 'task') return;
    if (B.task.kind === 'ult' && !B.task.picked) return;
    const s = $('b-say');
    if (B.task.kind === 'word' || (s && s.classList.contains('mask'))) {   // 看图说、凭记忆念的：先亮出答案
      if (s) { s.classList.remove('mask'); s.innerHTML = E.wordsHTML(B.task.target); }
      if (v < 2) { reveal(0, B.task.target, () => finishTask([20, 65, 88][v], false)); return; }   // 没念好：先看答案、听一遍
    }
    finishTask([20, 65, 88][v], false);
  }
  function finishTask(score, measured, why) {
    const t = B.task, b = B;
    B.turn = 'busy';
    if (B.onAsk) { const f = B.onAsk; B.onAsk = null; f(); }
    shout(t, score, measured);
    // 新手照顾：这一条答对了记一次（下次少给一点提示）；没对、或者是念不准才改成听的，退回「刚学」（下次整个亮着重新教）
    if ((t.g || t.mt) && t.q && E.metMark && (t.kind === 'word' || t.kind === 'sent')) E.metMark(t.q, score >= 55 && !t.fb);
    // 先教再考：这一场新学的词记下来，结算页再亮一遍
    if (t.nw && t.kind === 'word' && !(B.newW || (B.newW = [])).some(x => x.t === t.target)) B.newW.push({ t: t.target, em: t.em || '', m: t.mean !== undefined ? t.mean : gloss({ zh: t.zh }) });
    // 按能力换成听音选的回合（入门 / 初级，t.lv）：听对了按「带提示答对」记进复习（不升格），听错了降一格；不算开口说对，也不欠着
    if (t.listen && t.lv) { if (t.q) { if (score >= 55) { if (E.revRight) E.revRight(t.q, false, true); } else (E.revMiss || E.addWrong)(t.q); } }
    else if (t.listen) { if (t.q && E.revLater) E.revLater(t.q); }   // 听音选的回合（AI 用不了）：没开口，不算「开口说对」；这题欠着，联网后复习里要说
    else if (score >= 55) {
      E.S.stats.spoken++; E.qProg('spoken', 1);
      if (measured && score >= 85 && !B.hinted) { E.S.stats.perfect++; E.qProg('perfect', 1); }
      // 复习本：今天到期的算一次复习、课本新学的排进明天；带着提示（第二次机会、看了答案）答对的不升格
      if (t.q && E.revRight) E.revRight(t.q, false, !!B.hinted);
      if (t.nw && t.q && E.revMeet) E.revMeet(t.q, !!B.hinted);   // 先教再考：教的那一下说对了，明天进每日复习（规矩在 game.js）
      // 不看字说对（凭记忆说出来的）：周报「不看字说对了几句」和神兽里程碑只数句子（recall）；单词小招另记 recallW
      const memory = !B.hinted && ((t.kind === 'word' && t.fade >= 2) || B.blind || (t.kind === 'sent' && t.fade >= 2) || (t.kind === 'ult' && t.hid && !t.shown));
      if (measured && memory && t.q && E.dayLog) { const L = E.dayLog(), rk = t.kind === 'word' ? 'recallW' : 'recall'; L[rk] = (L[rk] || 0) + 1; }
    } else if (t.q) (E.revMiss || E.addWrong)(t.q);   // 对战里没念准：复习本里只降一格
    if (t.kind === 'catch') round(b, Object.assign(() => resolveCatch(score, b), { priority: true }));
    else if (t.kind === 'wake') round(b, () => resolveWake(score, b));
    else round(b, () => myAttack(score, why, b));
  }

  // ---------- 一个回合：速度快的先出手 ----------
  // mine：我方这回合做的事（async）；priority 的（道具、换怪兽、扔球）永远先
  const newStages = () => ({ atk: 0, def: 0, spd: 0 });
  const stageMul = s => s >= 0 ? (2 + s) / 2 : 2 / (2 - s);
  function spdOf(side) { const mon = monOf(side); let v = stats(mon).spd * stageMul(B.stg[side].spd); if (mon.st === 'par') v /= 2; return v; }
  async function round(b, mine) {
    const foeFirst = !(mine && mine.priority) && spdOf('foe') > spdOf('me');
    panel('');   // 说完了：面板收走，整个屏幕给战斗
    if (foeFirst) { msg(hx('b.faster', { name: spN(SPECIES[foe().sp]) })); await rest(800); }
    for (const who of foeFirst ? ['foe', 'me'] : ['me', 'foe']) {
      if (!live(b)) return;
      if (who === 'me') { if (mine) { const r = await mine(); if (r === 'end') return; } }
      else if (B.foeHp > 0 && B.hp[me().uid] > 0) await foeAct(b);
      if (!live(b)) return;
      if (B.leg && B.leg.due(B) && B.hp[me().uid] > 0) { menu(); return; }   // 盾张开了：它这一回合不再出手
      if (B.foeHp <= 0) { await foeFaint(b); return; }
      if (B.hp[me().uid] <= 0) { await myFaint(b); return; }
    }
    await endOfRound(b);
    if (!live(b)) return;
    if (B.foeHp <= 0) { await foeFaint(b); return; }
    if (B.hp[me().uid] <= 0) { await myFaint(b); return; }
    menu();
  }
  // 行动前：睡着、冰冻、麻痹、混乱、不听话
  async function canAct(side, b) {
    const mon = monOf(side), name = nm(mon);
    if (side === 'foe' && (mon.st === 'slp' || mon.st === 'frz')) {
      if (mon.st === 'slp') { mon.slp = (mon.slp || 1) - 1; if (mon.slp <= 0) mon.st = null; }
      else if (Math.random() < .25) mon.st = null;
      updHp();
      msg(hx(mon.st ? (mon.st === 'slp' ? 'b.ca.slp' : 'b.ca.frz') : 'b.ca.woke', { name }));
      await rest(900);
      if (!live(b) || mon.st) return false;
    }
    if (mon.st === 'par' && Math.random() < .25) { msg(hx('b.ca.par', { name })); if (B3) B3.status(side, 'par'); await rest(1000); return false; }
    if (B.conf[side] > 0) {
      B.conf[side]--;
      if (!B.conf[side]) { msg(hx('b.ca.confEnd', { name })); updHp(); await rest(700); if (!live(b)) return false; }
      else if (Math.random() < .33) {
        const s = stats(mon), dmg = Math.max(1, Math.round(s.atk * .5 * Math.sqrt((s.atk + 20) / (s.def + 20))));
        msg(hx('b.ca.confHit', { name }));
        if (B3) B3.status(side, 'conf');
        addHp(side, -dmg); pop(side === 'me' ? 'b-me' : 'b-foe', '-' + dmg, 'dmg'); updHp();
        await rest(1000);
        return false;
      }
    }
    if (side === 'me') {
      const cap = 20 + 10 * Object.keys(M().badges).length;
      if (mon.lv > cap && Math.random() < .3) { msg(hx('b.ca.obey', { name })); await rest(1200); return false; }
    }
    return live(b);
  }
  // 回合结束：烧伤、中毒扣血
  async function endOfRound(b) {
    for (const side of ['me', 'foe']) {
      const mon = monOf(side);
      if (!(mon.st === 'brn' || mon.st === 'psn') || hpOf(side) <= 0) continue;
      const dmg = Math.max(1, Math.floor(stats(mon).hp / 8));
      addHp(side, -dmg);
      msg(hx(mon.st === 'brn' ? 'b.eor.brn' : 'b.eor.psn', { name: nm(mon) }));
      if (B3) B3.status(side, mon.st);
      pop(side === 'me' ? 'b-me' : 'b-foe', '-' + dmg, 'dmg');
      updHp();
      await rest(900);
      if (!live(b)) return;
    }
  }
  // 伤害：攻击 × 招式威力 × 发音 × 属性克制 × 本属性加成 × 攻防比
  function damage(att, def, mv, mult) {
    const a = monOf(att), d = monOf(def), sa = SPECIES[a.sp];
    const atk = stats(a).atk * stageMul(B.stg[att].atk) * (a.st === 'brn' ? .6 : 1), dfn = stats(d).def * stageMul(B.stg[def].def);
    const e = eff(mv.type, d.sp), stab = sa.types.includes(mv.type) ? 1.2 : 1;
    const dmg = mult ? Math.max(1, Math.round(atk * POWER[mv.tier] * mult * e * stab * Math.sqrt((atk + 20) / (dfn + 20)) * (0.9 + Math.random() * 0.2))) : 0;
    return { dmg, e };
  }
  // 附加效果：招式有概率让对手烧伤 / 冰冻 / 麻痹 / 中毒 / 混乱
  const SIDE_FX = { fire: 'brn', ice: 'frz', spark: 'par', poison: 'psn', psychic: 'conf', ghost: 'conf' };
  async function sideEffect(att, def, mv) {
    const kind = SIDE_FX[mv.type];
    if (!kind || hpOf(def) <= 0) return;
    const chance = (kind === 'psn' ? .2 : .1) + (mv.tier === 2 ? .2 : 0);
    if (Math.random() < chance) await inflict(def, kind);
  }
  // 让一方陷入异常状态（已经有状态的不叠加；火系不会烧伤、冰系不会冻住……）
  async function inflict(side, kind) {
    const mon = monOf(side), s = SPECIES[mon.sp], name = spN(s);
    if (kind === 'conf') {
      if (B.conf[side]) return false;
      B.conf[side] = 2 + rnd(3);
    } else {
      const immune = { brn: ['fire'], frz: ['ice'], par: ['spark'], psn: ['poison', 'steel'], slp: [] }[kind];
      if (mon.st || s.types.some(t => immune.includes(t))) return false;
      mon.st = kind;
      if (kind === 'slp') mon.slp = 1 + rnd(3);
    }
    updHp();
    if (B3) B3.status(side, kind);
    msg(hx('b.got', { name, got: STATUS[kind].got }));
    E.SFX.bad();
    await rest(1000);
    return true;
  }
  // 能力升降
  async function stage(side, stat, n) {
    const cur = B.stg[side][stat], nv = Math.max(-6, Math.min(6, cur + n)), name = nm(monOf(side));
    const sl = tx('b.stat.' + stat + 'L');   // 攻击 / 防御 / 速度
    if (nv === cur) { msg(hx(n > 0 ? 'b.stg.maxUp' : 'b.stg.maxDown', { name, stat: sl })); await rest(800); return; }
    B.stg[side][stat] = nv;
    updHp();
    if (B3) B3.buff(side, n > 0);
    msg(hx(n > 0 ? (n > 1 ? 'b.stg.up2' : 'b.stg.up1') : (n < -1 ? 'b.stg.down2' : 'b.stg.down1'), { name, stat: sl }));
    await rest(900);
  }
  // 辅助招式的效果
  async function supEffect(att, def, sup) {
    const b = B;
    if (sup.status) {
      const ok = await inflict(def, sup.status);
      if (!live(b)) return;
      if (!ok) { msg(hx('b.noEffect')); await rest(800); if (!live(b)) return; }
    }
    if (sup.fx) {
      for (const [stat, n] of Object.entries(sup.fx.self || {})) { await stage(att, stat, n); if (!live(b)) return; }
      for (const [stat, n] of Object.entries(sup.fx.foe || {})) { await stage(def, stat, n); if (!live(b)) return; }
    }
    if (sup.heal) {
      const mon = monOf(att), max = stats(mon).hp, v = Math.round(max * sup.heal);
      if (hpOf(att) >= max) { msg(hx('b.hpFull')); await rest(800); return; }
      addHp(att, v); updHp();
      if (B3) B3.heal(att);
      pop(att === 'me' ? 'b-me' : 'b-foe', '+' + v, 'heal');
      msg(hx('b.healed', { name: nm(mon) }));
      await rest(900);
    }
  }

  // ---------- 动画 ----------
  function center(id, head) {
    if (B3) return B3.screenPos(id === 'b-foe' ? 'foe' : 'me', head);
    const a = $('b-arena').getBoundingClientRect(), r = $(id).getBoundingClientRect();
    return [r.left - a.left + r.width / 2, r.top - a.top + r.height / 2];
  }
  // 对战里怪兽开口（mon-talk.js）：气泡挂在它头上，跟着它走。收场了、换了一只 → null，气泡就收掉
  const onPage = q => { const a = $('b-arena'), r = a && a.getBoundingClientRect(); return r ? { x: r.left + q.x, y: r.top + q.y, box: q.box && [r.left + q.box[0], r.top + q.box[1], r.left + q.box[2], r.top + q.box[3]] } : null; };
  const headOf = (b, side, id) => () => {
    const m = live(b) && $('b-' + side) ? side === 'me' ? me() : foe() : null; if (!m || m.sp !== id) return null;
    let x = null; try { x = B3 && B3.screenBox ? B3.screenBox(side) : null; } catch (e) { /* 正在收摊 */ }
    if (x) return onPage({ x: (x[0] + x[2]) / 2, y: x[1], box: x });
    if (B3) { const c = center('b-' + side, true); return onPage({ x: c[0], y: c[1] }); }
    const r = $('b-' + side).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * .1, box: [r.left, r.top, r.right, r.bottom] };
  };
  // 开口：mood 是 greet / hurt / happy。没有录音就照旧叫一声（o.fallback）→ { ms, spoken }
  function mouth(b, side, mood, o) {
    const id = (side === 'me' ? me() : foe()).sp;
    if (window.MonTalk) return MonTalk.say(id, mood, Object.assign({ where: 'battle', key: side, at: headOf(b, side, id) }, o));
    const kind = o && o.fallback !== undefined ? o.fallback : 'cry';
    return window.MonCry && kind ? MonCry.play(id, kind, { wait: o && o.wait }).then(ms => ({ ms, spoken: false })) : Promise.resolve({ ms: 0, spoken: false });
  }
  // 弹窗、结算页里的那张图：气泡挂在图上面。图没了 → null
  const picAt = sel => () => { const e = document.querySelector(sel), r = e && e.getBoundingClientRect(); return r && r.width ? { x: r.left + r.width / 2, y: r.top, box: [r.left, r.top, r.right, r.bottom] } : null; };
  const petTalk = (mon, mood, o) => { if (window.MonTalk) MonTalk.say(mon.sp, mood, Object.assign({ where: 'modal', at: picAt('#modal .sum-top .sum-pic'), wait: MonTalk.RULE.WAIT }, o)); else if (window.MonCry) MonCry.play(mon.sp, mood === 'happy' ? 'happy' : 'cry', { wait: true }); };
  async function projectile(from, to, type) {
    const arena = $('b-arena'); if (!arena) return;
    const [x1, y1] = center(from), [x2, y2] = center(to);
    const p = document.createElement('span');
    p.className = 'proj orb orb-' + type;
    p.style.left = x1 + 'px'; p.style.top = y1 + 'px';
    arena.appendChild(p);
    void p.offsetWidth;
    p.style.left = x2 + 'px'; p.style.top = y2 + 'px'; p.style.transform = 'translate(-50%,-50%) scale(1.8)';
    await sleep(E.reduced ? 50 : 460);
    p.remove();
  }
  // 跳出来的数字和牌子。cls：dmg 掉血 / crit 暴击 / weak 打中弱点 / low 不太管用 / block 挡住了 / heal 回血 / miss 没打中 / lbl 牌子（k：从数字往上第几块）
  // 数字一个一个蹦出来；描边是后面垫的一层（data-t），老 WebView 也有
  // at：从哪冒出来（不写 = 那只怪兽现在的位置）；同一下打出来的数字和牌子用同一个点，怪兽被打飞了也不散开
  // tr = { side, a, dx }：3D 战场里跟着那只怪兽在画面上走（a = 命中那一刻它头顶外侧在哪）。镜头命中后还在推近、怪兽被打飞时，
  // 数字和牌子一起挪，一直冒在头顶外侧（以前只在命中那一刻算一次，横屏推近以后「-35 / 不太管用」压在它胸口上）。
  // 横屏矮：头顶高过名牌那么高时数字被「别压到名牌」挡下来，会落到它身上——这时整组往它身子旁边让（dx，数字定、牌子跟着），哪边放得下放哪边
  const POPS = []; let popRaf = 0;
  function popAt(q, snap) {
    let c = null, b = null; try { c = B3.screenPos(q.side, true); b = q.num && B3.screenBox ? B3.screenBox(q.side) : null; } catch (e) { c = null; }
    if (!c) return;
    const t = q.tr, x = q.cx(q.x0 + c[0] - q.a[0]), y = q.cy(q.y0 + c[1] - q.a[1]);
    if (q.num) {
      let want = 0;
      if (b && y > b[1] + (b[3] - b[1]) * .15 && y < b[3] && x > b[0] - q.hw && x < b[2] + q.hw) {
        const L = b[0] - q.hw - 8, R = b[2] + q.hw + 8, okL = L >= q.hw, okR = R <= q.xm;
        if (okL && (q.side === 'me' || !okR)) want = L - x; else if (okR) want = R - x;
      }
      t.dx = snap || t.dx == null ? want : t.dx + (want - t.dx) * .3;   // 慢慢滑过去，不一下跳开
    }
    q.s.style.translate = (Math.max(q.hw, Math.min(q.xm, x + (t.dx || 0))) - q.x).toFixed(1) + 'px ' + (y - q.y).toFixed(1) + 'px';
  }
  function popTrack() {
    popRaf = 0;
    for (let i = POPS.length - 1; i >= 0; i--) { const q = POPS[i]; if (!q.s.isConnected || !B3) POPS.splice(i, 1); else popAt(q); }
    if (POPS.length) popRaf = requestAnimationFrame(popTrack);
  }
  function pop(id, text, cls, k, at, tr) {
    const arena = $('b-arena'), hud = arena && arena.querySelector('.b-hud'); if (!arena || !$(id)) return;
    let [x, y] = at || center(id);
    const s = document.createElement('span'), num = /^[-+]\d+$/.test(text), W = arena.clientWidth, H = arena.clientHeight;
    const fr = B && !B.away && LANDQ.matches ? W - $('b-panel').offsetLeft : 0, top = hud ? hud.offsetTop + hud.offsetHeight : 0;
    s.className = 'b-pop ' + (cls || '') + (num ? ' num' : ' tag');
    s.innerHTML = (cls && /crit/.test(cls) && num ? '<span class="pop-star"></span>' : '') + (num ? [...text].map((c, i) => '<u data-t="' + c + '" style="--i:' + i + '">' + c + '</u>').join('') : '<u data-t="' + E.esc(text) + '">' + E.esc(text) + '</u>');
    const half = num ? 34 + text.length * 12 : 60, up = num ? 0 : 50 + (k || 0) * 32;
    const cx = v => Math.max(half, Math.min(W - fr - half, v)), cy = v => Math.max(top + 104, Math.min(H - 90, v - 40)) - up;   // 牌子从数字往上摞，最上面那块也不压到名牌
    const x0 = x, y0 = y; x = cx(x0); y = cy(y0);
    s.style.left = x.toFixed(0) + 'px'; s.style.top = y.toFixed(0) + 'px';
    arena.appendChild(s);
    if (tr && B3 && B3.screenPos && typeof requestAnimationFrame === 'function') { const q = { s, tr, side: tr.side, a: tr.a, x0, y0, x, y, cx, cy, num, hw: half, xm: W - fr - half }; popAt(q, true); POPS.push(q); if (!popRaf) popRaf = requestAnimationFrame(popTrack); }   // 晚冒出来的牌子一出来就在挪过以后的地方
    setTimeout(() => s.remove(), 1200);
  }
  // 打中那一下：数字的样子跟着结果走（暴击 > 挡住了 > 打中弱点 > 不太管用），牌子一块一块往上摞
  function popHit(id, dmg, labels) {
    const has = key => labels.includes(tx(key)), kind = l => (l === tx('b.crit') ? ' crit' : l === tx('b.eff.weak') ? ' weak' : l === tx('b.lbl.block') ? ' block' : l === tx('b.lbl.mem') ? ' mem' : ' low');
    if (!(dmg > 0)) { pop(id, 'MISS', 'miss'); return; }
    const b = B, at = $(id) ? center(id, true) : null, tr = at && B3 ? { side: id === 'b-foe' ? 'foe' : 'me', a: at.slice() } : null;   // 3D 战场里冒在头顶外侧，不压在脸上；跟着它在画面上走（tr）
    if (at && B3) at[1] += 26;
    sfxCue('number', { n: has('b.crit') ? 4 : has('b.eff.weak') ? 2 : 0 });
    pop(id, '-' + dmg, 'dmg' + (has('b.crit') ? ' crit' : '') + (has('b.lbl.block') ? ' block' : has('b.eff.weak') ? ' weak' : has('b.eff.low') || has('b.eff.barely') ? ' low' : ''), 0, at, tr);
    if (at) at[1] -= has('b.crit') ? 16 : has('b.eff.weak') ? 8 : 0;   // 数字越大，牌子让得越高
    labels.forEach((l, k) => setTimeout(() => { if (live(b)) pop(id, l, 'lbl' + kind(l), k, at, tr); }, 160 + k * 160));
  }
  // 轮到谁：3D 战场里它脚下的光圈亮着（null = 都不亮）
  function glowTurn(side) { if (B3 && B3.turn) { try { B3.turn(side); } catch (e) { /* 忽略 */ } } }
  // info = { name, zh, sp }：招式英文名、中文名、出招的物种（3D 战斗的大招过场 / 中招横幅显示）
  async function strike(fromId, toId, type, dmg, labels, tier, info) {
    const b = B, crit = labels.includes(tx('b.crit')), to = toId === 'b-me' ? 'me' : 'foe', from = to === 'me' ? 'foe' : 'me';
    const jolt = () => {
      // 只有自己的怪兽叫疼：对手挨打时「某某，用某某招！」还没念完，等念完再叫已经晚了快两秒，它那边有受击音效就够了
      // 一下掉了四分之一以上、还站得住：说一句（一场最多两句），别的照旧叫一声
      const b0 = B, m0 = B && to === 'me' ? me() : null, R = window.MonTalk && MonTalk.RULE;
      if (m0 && R && dmg >= stats(m0).hp * R.HURT && dmg < B.hp[m0.uid] && (B.ouch | 0) < R.HURT_MAX) mouth(B, 'me', 'hurt', { wait: 1100, fallback: 'hurt' }).then(r => { if (r.spoken) b0.ouch = (b0.ouch | 0) + 1; });
      else if (m0) window.MonCry?.play(m0.sp, 'hurt', { wait: 1100 });
      const c = document.querySelector('#b-arena .hpcard.' + to); if (c) { c.classList.remove('jolt'); void c.offsetWidth; c.classList.add('jolt'); }
    };   // 挨打的那块名牌抖一下
    cue(from, 'command');
    if (B3) {
      await B3.attack(from, type, tier || 0, false, info);
      if (!live(b) || !B3 || !$(toId)) return;
      if (dmg > 0) {
        // 受击音效：有战斗合成音效（battle-sfx.js，带儿童安全的滤波和限幅）就用它的「hit」，不再叠一层老的方波 / 锯齿波音效
        if (window.BattleSFX && BattleSFX.enabled) { if (E.S.settings.sfx !== false) BattleSFX.play(type, 'hit', tier || 0, { side: to }); } else E.SFX.hit();
        // 这一下会不会打倒它：倒下那一刻放慢、镜头绕着它转（血是打完才扣的，这里先算）
        B3.hit(to, { crit, tier: tier || 0, ko: dmg >= (to === 'foe' ? B.foeHp : B.hp[me().uid]) });
        jolt();
      }
      popHit(toId, dmg, labels);
      await rest(dmg > 0 ? (crit ? 1300 : 1100) : 600);   // 挨打的画面多留一会儿
      return;
    }
    const f = $(fromId);
    f.classList.add('lunge', 'attack');
    await sleep(200);
    if (!live(b)) return;
    f.classList.remove('lunge');
    await projectile(fromId, toId, type);
    if (!live(b)) return;
    f.classList.remove('attack');
    const t = $(toId); if (!t) return;
    if (dmg > 0) {
      t.classList.remove('hit'); void t.offsetWidth; t.classList.add('hit');
      E.SFX.hit();
      burst(toId, type, crit);
      if (crit) { const ar = $('b-arena'); ar.classList.remove('shake'); void ar.offsetWidth; ar.classList.add('shake'); }
      jolt();
    }
    popHit(toId, dmg, labels);
    await rest(650);
  }

  // ---------- 英语冠军赛的特殊规则 ----------
  // words 单词擂主：小招伤害 ×1.5；listen 听力擂主：防御只有 8 秒；clear 口语擂主：念得很准 ×1.6、一般 ×0.8；talk 对话擂主：一上场就有 3 格能量
  // rotate：冠军每只怪兽换一种规则
  const RULE_KINDS = ['words', 'listen', 'clear', 'talk'];   // 说明在字表 b.rule.<规则>
  const ruleText = k => (RULE_KINDS.includes(k) ? tx('b.rule.' + k) : '');
  const ruleNow = () => !B || !B.rules ? null : B.rules.rotate ? B.rules.rotate[B.fi % B.rules.rotate.length] : B.rules.kind;
  const rule = k => ruleNow() === k;

  // ---------- 我方出手 ----------
  async function myAttack(score, why, b) {
    if (!(await canAct('me', b)) || !live(b)) return;
    const m = me(), sm = SPECIES[m.sp], mvo = B.mv, mv = mvName(mvo);
    let mult = score >= 85 ? 1.3 : score >= 55 ? 1 : score >= 30 ? 0.6 : 0;
    if (rule('clear')) mult = score >= 85 ? 1.6 : score >= 55 ? 0.8 : score >= 30 ? 0.4 : 0;
    if (B.hinted) mult = Math.min(mult, 1);
    // 暴击：念得很准（每个词都对，打分最多 84 分就不会到 85）而且没看提示；开场练三下（B.turns）没有暴击
    const crit = score >= 85 && !B.hinted && !mvo.sup && !B.turns;
    // 🔥 不看字念：中招念对伤害 ×1.5（念不好就按普通的算，不额外扣）
    const blind = B.blind && !B.hinted && score >= 55 && !mvo.sup;
    if (blind) mult *= 1.5;
    // 新教学（TEACH.md §11）：整句亮着 ×1、首字母 ×1.25、凭记忆 ×1.5；看了提示、改成听的按整句亮着算
    const T0 = B.task, pw = E.teach && !mvo.sup && T0 && mult > 0 ? E.teach.power(B.hinted ? 0 : T0.kind === 'ult' ? (T0.hid && !T0.shown ? 2 : 0) : T0.fade || 0) : 1;
    mult *= pw;
    if (rule('words') && mvo.tier === 0 && !mvo.sup) mult *= 1.5;
    mult *= hearts(m) >= 5 ? 1.1 : hearts(m) >= 3 ? 1.05 : 1;
    panel('');
    msg(hx('b.used', { name: nm(m), mv: mvN(mv) }));
    E.say(nm(m) + ', use ' + mv[0] + '!');
    if (mvo.sup) {
      if (score < 55) { msg(hx('b.supFail', { why: why || tx('b.why.unclear'), mv: mvN(mv) })); await rest(1000); return; }
      addEnergy(1);
      cue('me', 'command');
      if (B3) await B3.attack('me', mvo.type, 0, true, { name: mvN(mv), zh: gloss({ zh: mv[1], en: mv[0] }) || '', sp: spOf(m) });
      if (!live(b)) return;
      await supEffect('me', 'foe', mvo.sup);
      return;
    }
    let { dmg, e } = damage('me', 'foe', mvo, mult);
    // 开场练三下：博士的小怪兽要挨满三下（不然念对一两句它就累倒了，练不够三句）——每下最多打掉三分之一
    if (B.turns && dmg) dmg = Math.min(dmg, Math.max(1, Math.floor((stats(foe()).hp - 1) / B.turns)));
    if (B.leg && dmg) dmg = Math.min(dmg, Math.max(1, B.foeHp - B.leg.floor(stats(foe()).hp)));   // 神兽：这一下最多打到盾那条线，数字也写真的掉了多少
    if (mvo.tier === 2) B.energy = 0; else if (mult) addEnergy(1);
    const labels = [];
    if (crit && dmg) labels.push(tx('b.crit'));
    if ((blind || pw >= 1.5) && dmg) labels.push(tx('b.lbl.mem'));
    if (dmg && effLabel(e)) labels.push(effLabel(e));
    await strike('b-me', 'b-foe', mvo.type, dmg, labels, mvo.tier, { name: mvN(mv), zh: gloss({ zh: mv[1], en: mv[0] }) || '', sp: spOf(m) });
    if (!live(b)) return;
    addHp('foe', -dmg);
    if (B.turns) B.foeHp = Math.max(1, B.foeHp);
    if (dmg && foe().st === 'frz' && mvo.type === 'fire') { foe().st = null; }
    updHp();
    msg(dmg ? hx(crit ? (blind ? 'b.hit.critBlind' : 'b.hit.crit') : blind ? 'b.hit.blind' : mult < 1 ? 'b.hit.graze' : 'b.hit.ok') + (e > 1 ? hx('b.hit.weak') : e < 1 ? hx('b.hit.low') : '') : hx('b.miss', { why: why || tx('b.why.miss') }));
    await rest(900);
    if (dmg && live(b)) await sideEffect('me', 'foe', mvo);   // 停顿的时候离开了对战（B 已经清掉）就不再上状态
  }
  // 叫醒自己的怪兽
  async function resolveWake(score, b) {
    const m = me(), name = nm(m), slp = m.st === 'slp';
    panel('');
    if (score >= 55 && Math.random() < (score >= 85 ? .9 : .6)) {
      m.st = null; updHp();
      msg(hx(slp ? 'b.wk.slp' : 'b.wk.frz', { name }));
      E.SFX.ok(2);
    } else msg(hx(slp ? 'b.wk.no.slp' : 'b.wk.no.frz', { name, tip: tx(score < 55 && !(E.teach && b.task.listen) ? 'b.wk.tip.clear' : 'b.wk.tip.next') }));
    await rest(1100);
  }

  // ---------- 对手出手：听懂它的咒语来防御 ----------
  function foeMoveChoice(f) {
    const mv = movesOf(f), dmgMv = mv.filter(x => !x.sup && x.tier < 2), ult = mv.find(x => x.tier === 2), sup = mv.filter(x => x.sup);
    if (ult && B.fen >= 3 && (B.kind !== 'wild' || Math.random() < .4)) { B.fen = 0; return ult; }
    if (sup.length && Math.random() < .22) {
      const s = pick(sup);
      if (!(s.sup.status && (me().st || s.sup.status === 'conf' && B.conf.me))) return s;
    }
    return dmgMv.length ? pick(dmgMv) : { type: SPECIES[f.sp].types[0], tier: 0 };
  }
  async function foeAct(b) {
    // 开场练三下（B.turns）：博士的小怪兽只陪你练，不还手、不用药（不出防守那一屏；TEACH.md §2.1「三句都是今天学的」）
    if (B.turns) return;
    const f = foe(), sf = SPECIES[f.sp];
    // 训练师和岛主体力低的时候会用药
    if (B.fpot > 0 && B.foeHp < stats(f).hp * .3 && Math.random() < .7) {
      B.fpot--;
      const v = Math.round(stats(f).hp * .5);
      addHp('foe', v); updHp();
      if (B3) B3.heal('foe');
      pop('b-foe', '+' + v, 'heal');
      msg(hx('b.foePotion', { who: B.kind === 'leader' ? bossName(B.z) : trWho(B.trainer), name: spN(sf) }));
      E.say('Here, take this potion!', undefined, B.kind === 'leader' && window.EchoWorld && EchoWorld.leaderG ? EchoWorld.leaderG(B.z) : 'm');
      await rest(1300);
      return;
    }
    if (!(await canAct('foe', b)) || !live(b)) return;
    B.fen++;
    const mvo = foeMoveChoice(f);
    await new Promise(res => { B.defDone = res; foeTurn(b, mvo); });
  }
  async function foeTurn(b, mvo) {
    B.turn = 'foe'; glowTurn('foe');
    const f = foe(), sf = SPECIES[f.sp], esc = E.esc;
    let d;
    // 听力防御也先出今天到期的复习题（pickQ），干扰项从同一个小岛 / 单元里挑
    // 选项是这句咒语的中文意思；界面语言里没有意思（英语界面）就改成「它念的是哪一句」，选项是英文原句（单词题照样带图）
    const mean = x => gloss({ zh: x[1] }), byEn = mean(['', '-']) == null;
    // 新手照顾（game.js 的「🤝 新手照顾」）：防守只考学过的。句子一句学过的都没有 → 这回合考单词；单词也一个都没学过 →
    // 对手念的那个词连图带字亮出来（teach：等于教一个，不计时）
    const G = gentle();
    let mv = mvo.tier === 0 && !mvo.sup ? 0 : 1, pre = null, teach = false;
    if (G) {
      pre = pickQ(mv === 0 ? 'word' : 'sent', { def: true });
      if (!pre && mv === 1) { mv = 0; pre = pickQ('word', { def: true }); }
      if (!pre) { mv = 0; pre = pickQ('word', { teach: true }); teach = !!(pre && pre.fresh); }
    }
    if (E.lang || E.teach) d = langDef(mv, pre);   // 别的语言的课：意思按 E.meanOf（英语界面给英文意思），中文课的条目没有中文意思也挑得出干扰项
    else if (mv === 0) {
      const p = pre || pickQ('word', SOFT), it = p.it;
      const others = shuffle(p.d.words.filter(x => x !== it && x[1] !== it[1] && (!byEn || x[0] !== it[0]))).slice(0, 2);
      d = { q: p.q, spell: it[0], ans: it[0] + (byEn ? '' : ' = ' + mean(it)), opts: shuffle([{ c: true, e: it[2], t: byEn ? it[0] : mean(it) }, ...others.map(o => ({ e: o[2], t: byEn ? o[0] : mean(o) }))]) };
    } else {
      const p = pre || pickQ('sent', SOFT), it = p.it;
      const others = shuffle(p.d.sents.filter(x => x[0] !== it[0] && x[1] !== it[1])).slice(0, 2);
      d = { q: p.q, spell: it[0], ans: it[0] + (byEn ? '' : ' = ' + mean(it)), opts: shuffle([{ c: true, t: byEn ? it[0] : mean(it) }, ...others.map(o => ({ t: byEn ? o[0] : mean(o) }))]) };
    }
    d.mv = mv; d.mvo = mvo; d.type = mvo.type; d.g = G; d.teach = teach; d.em = teach && pre ? pre.it[2] || '' : ''; B.def = d;
    const nm = mvName(mvo);
    msg(hx(mvo.tier === 2 ? 'b.def.msgUlt' : 'b.def.msg', { name: spN(sf), mv: mvN(nm), zh: zhOfL({ zh: nm[1], en: nm[0], c: 'move' }) }));
    panel('<div class="task def' + (teach ? ' teach' : '') + (mv === 0 ? ' d-word' : '') + '"><div class="b-timer"' + (teach ? ' hidden' : '') + '><i id="b-timer"></i></div><div class="task-h"><button class="spk mini" data-act="bDefHear" aria-label="' + hx('b.hearAgain') + '">' + E.SPK + '</button><span>' + hx(teach ? ((E.lang || E.teach ? d.byEn : byEn) ? 'b.def.teachEn' : 'b.def.teach') : (E.lang || E.teach ? d.byEn : byEn) ? 'b.def.hEn' : 'b.def.h') + '</span></div>' +
      '<div class="t-main">' + (!teach && !d.byEn && !heard(d.spell) ? '<div class="def-word"><div class="say-text" id="b-defw">' + (E.lang ? E.ruby(d.spell) : esc(d.spell)) + '</div></div>' : '') + (teach ? '<div class="def-word">' + (d.em ? '<span class="say-emoji">' + d.em + '</span>' : '') + '<div class="say-text" id="b-defw">' + (E.lang ? E.ruby(d.spell) : esc(d.spell)) + '</div></div>' : '') +
      '<div class="opts' + (mv === 0 ? '' : ' list') + '">' + d.opts.map((o, k) => '<button class="opt" data-act="bDef" data-i="' + k + '">' + (o.e ? '<span class="o-e">' + o.e + '</span>' : '') + '<span class="o-t">' + (E.lang && d.byEn ? E.ruby(o.t) : esc(o.t)) + '</span></button>').join('') + '</div></div></div>', 'def');   // 选项是意思时不标读音（中文意思「家」碰巧也是日语词，以前被标上了 いえ）
    $('b-foe').classList.add('attack');
    if (!heard(d.spell)) defShow(d); else await hearOr(d.spell, undefined, 'm', () => defShow(d));
    if (!live(b) || B.def !== d || d.done) return;
    $('b-foe').classList.remove('attack');
    if (teach) return;   // 教的那一回合不计时
    d.left = d.total = (rule('listen') ? 8 : G ? 20 : 12) * 1000;
    defClock();
  }
  // 只计看得见题目的时间。切后台也可能发生在第一遍朗读结束前。
  function defClock() {
    const b = B, d = b && b.def;
    if (!d || d.done || !d.total) return;
    const now = performance.now(), bar = $('b-timer');
    if (document.hidden) {
      if (d.end == null) return;
      clearTimeout(b.defTimer);
      d.left = Math.max(0, d.end - now); d.end = null;
    } else {
      if (d.end != null) return;
      d.left = Math.max(5000, d.left); d.end = now + d.left;
      b.defTimer = setTimeout(() => { if (live(b) && b.def === d && !document.hidden) defend(-1); }, d.left);
    }
    if (bar) {
      bar.style.transition = 'none'; bar.style.width = d.left / d.total * 100 + '%';
      if (!document.hidden) { void bar.offsetWidth; bar.style.transition = 'width ' + d.left + 'ms linear'; bar.style.width = '0%'; }
    }
  }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', defClock);   // 测试和工具在 node 里也读这个文件，那里没有页面
  // 别的语言的课：对手念的咒语（课程里的词 / 句子），选它的意思；有一个选项没有意思（比如中文界面学中文）就选听到的原文
  function langDef(mv, pre) {
    const p = pre || pickQ(mv === 0 ? 'word' : 'sent', SOFT), it = p.it, L = mv === 0 ? p.d.words : p.d.sents, m = x => E.meanOf(x);
    const others = shuffle(L.filter(x => x !== it && x[0] !== it[0] && (m(x) == null || m(x) !== m(it)))).slice(0, 2);
    const byM = [it].concat(others).every(x => m(x) != null);
    const opt = x => Object.assign(mv === 0 ? { e: x[2] } : {}, { t: byM ? m(x) : x[0] });
    return { q: p.q, spell: it[0], ans: it[0] + (byM ? ' = ' + m(it) : ''), byEn: !byM, opts: shuffle([Object.assign(opt(it), { c: true })].concat(others.map(opt))) };
  }
  async function defend(i) {
    const d = B && B.def;
    if (!d || d.done) return;
    d.done = true;
    clearTimeout(B.defTimer);
    const b = B, ok = i >= 0 && d.opts[i].c, finish = () => { const r = b.defDone; b.defDone = null; if (r) r(); };
    document.querySelectorAll('#b-panel .opt').forEach((btn, k) => btn.classList.add(d.opts[k].c ? 'right' : k === i ? 'wrong' : 'dim'));
    const bar = $('b-timer'); if (bar) { bar.style.transition = 'none'; }
    if (d.g && E.metMark) E.metMark(d.q, ok);   // 新手照顾：听对了记一次，没听懂的退回「刚学」
    if (d.read && d.q) d.q.skill = 'read';
    if (ok) { addEnergy(1); if (!d.read) { E.S.stats.listen++; E.qProg('listen', 1); } E.SFX.ok(2); if (E.revRight) E.revRight(d.q); }
    else { (E.revMiss || E.addWrong)(d.q); E.SFX.bad(); }   // 没听懂：复习本里只降一格
    msg(ok ? hx('b.def.ok') + hx(d.mvo.sup ? 'b.def.okSup' : 'b.def.okHit') : d.read ? hx(i < 0 ? 'b.def.late' : 'b.read.wrong') : hx(i < 0 ? 'b.def.late' : 'b.def.wrong') + hx('b.def.ans', { ans: d.ans }));
    await sleep(700);
    if (!live(b)) return finish();
    panel('');
    const fo = foe(), fn = mvName(d.mvo), fi = fo ? { name: mvN(fn), zh: zhL({ zh: fn[1], en: fn[0], c: 'move' }) || '', sp: spOf(fo) } : null;   // 给 3D 战斗的招式名（中文名中文界面才有）和物种
    if (d.mvo.sup) {
      cue('foe', 'command');
      if (B3) await B3.attack('foe', d.type, 0, true, fi);
      if (!live(b)) return finish();
      if (!ok) await supEffect('foe', 'me', d.mvo.sup);
      return finish();
    }
    const { dmg: raw, e } = damage('foe', 'me', d.mvo, [0.8, 1, 1.15][d.mvo.tier] * 1);
    let dmg = Math.max(1, Math.round(raw * (ok ? 0.15 : 1)));
    // 很亲的怪兽：本来要倒下了，想着主人又站了起来
    const hold = hearts(me()) >= 4 && B.hp[me().uid] > 1 && dmg >= B.hp[me().uid] && Math.random() < .2;
    if (hold) dmg = B.hp[me().uid] - 1;
    await strike('b-foe', 'b-me', d.type, dmg, ok ? [tx('b.lbl.block')] : effLabel(e) ? [effLabel(e)] : [], d.mvo.tier, fi);
    if (!live(b)) return finish();
    addHp('me', -dmg);
    if (hold) { msg(hx('b.hold', { name: nm(me()) })); E.say(nm(me()) + ' did not give up!'); await rest(1300); }
    if (!live(b)) return finish();
    if (me().st === 'frz' && d.type === 'fire') me().st = null;
    updHp();
    await rest(500);
    if (!ok && live(b)) await sideEffect('foe', 'me', d.mvo);
    finish();
  }

  // ---------- 经验、升级、学新招 ----------
  function gainMonXp(mon, xp, quiet) {
    const lv0 = mon.lv;
    mon.xp += xp;
    ensureMoves(mon);
    while (mon.xp >= xpNeed(mon.lv) && mon.lv < 100) {
      mon.xp -= xpNeed(mon.lv); mon.lv++;
      befriend(mon, 2);
      if (B && B.hp[mon.uid] > 0) { B.hp[mon.uid] += 6; updHp(); }
      if (!quiet) E.toast(tx('b.lvup', { name: nm(mon), lv: mon.lv }), 'gold');
      const pend = M().pendingEvo || (M().pendingEvo = []);
      if (lvEvo(mon) && !pend.includes(mon.uid)) pend.push(mon.uid);
      learnAt(mon, mon.lv);
    }
    if (mon.lv >= 100) mon.xp = xpNeed(100);
    // 对战里场上这只升了级：身上放一次升级的光（连升几级也只放一次）
    if (mon.lv > lv0 && B && B3 && B3.levelUp && monOf('me') === mon) { try { B3.levelUp('me'); } catch (e) { /* 忽略 */ } }
  }
  // 到了这个等级能学的招式：没满 4 个直接学会，满了就排队问要不要换
  function learnAt(mon, lv) {
    learnset(SPECIES[mon.sp]).filter(([l]) => l === lv).forEach(([, id]) => {
      if (mon.moves.includes(id)) return;
      if (mon.moves.length < 4) { mon.moves.push(id); E.toast(tx('b.learned', { name: nm(mon), mv: mvN(mvName(parseMove(id))) }), 'gold'); }
      else (M().pendingLearn || (M().pendingLearn = [])).push({ u: mon.uid, id });
    });
  }
  // 学新招：选一个忘掉，然后大声说 "Emberpup, learn Flame Wave!"
  function learnNext() {
    const q = M().pendingLearn || [];
    if (!q.length || !$('modal').hidden) return false;
    const it = q[0], mon = byUid(it.u);
    if (!mon || mon.moves.includes(it.id)) { q.shift(); E.save(); return learnNext(); }
    const s = SPECIES[mon.sp], nm = mvName(parseMove(it.id));
    E.openModal('<h2>' + hx('b.learn.t', { name: spN(s) }) + '</h2><div class="learn-new">' + moveCard(parseMove(it.id)) + '</div><p>' + hx('b.learn.p', { mv: mvN(nm) }) + '</p>' +
      '<div class="learn-old">' + mon.moves.map((id, k) => '<button class="btn ghost" data-act="mForget" data-k="' + k + '">' + moveCard(parseMove(id)) + '</button>').join('') + '</div>' +
      '<button class="btn ghost wide" data-act="mForget" data-k="-1">' + hx('b.learn.no') + '</button>', { locked: true });
    E.say(s.en + ' can learn ' + nm[0] + ' now!');
    return true;
  }
  function forget(k) {
    const q = M().pendingLearn || [], it = q[0];
    if (!it) { E.closeModal(); return; }
    const mon = byUid(it.u), s = SPECIES[mon.sp], nm = mvName(parseMove(it.id));
    if (k < 0) { q.shift(); E.save(); E.closeModal(); E.toast(tx('b.learn.skip', { name: spN(s), mv: mvN(nm) })); setTimeout(afterBattleQueue, 300); return; }
    const old = mvName(parseMove(mon.moves[k]));
    const ln = learnL('learn a move', null, s.en + ', learn ' + nm[0] + '!'), line = ln ? ln.t : s.en + ', learn ' + nm[0] + '!', sr = E.speakMode() === 'sr';   // 别的课：翻好的那句，没有就换成这座岛课程里的一句
    E.openModal('<h2>' + hx('b.learn.ok', { mv: old[0] }) + '</h2><p>' + hx('b.learn.say') + '</p><div class="say-text" id="lr-say">' + E.wordsHTML(line) + '</div>' + meanHTML(ln) +
      (sr ? '<button class="mic" id="lr-mic" data-act="mLearnMic" data-k="' + k + '">' + E.MIC + '</button><div class="mic-hint" id="lr-hint">' + hx('b.mic.say') + '</div>' : '<button class="btn leaf wide" data-act="mLearnGo" data-k="' + k + '">' + hx('b.said') + '</button>') +
      '<button class="btn ghost wide" data-act="mHearLearn">' + hx('b.listen') + '</button>', { locked: true });
    E.say(line);
  }
  function learnDone(k) {
    const q = M().pendingLearn || [], it = q.shift();
    if (!it) return;
    const mon = byUid(it.u);
    if (mon) mon.moves[k] = it.id;
    E.save(); E.closeModal(); E.SFX.win();
    E.toast(tx('b.learned', { name: nm(mon), mv: mvN(mvName(parseMove(it.id))) }), 'gold');
    setTimeout(afterBattleQueue, 400);
  }
  async function learnMic(k) {
    const m = $('lr-mic'); if (!m) return;
    if (E.RT.listening) { E.stopListening(); return; }
    m.classList.add('on'); m.innerHTML = E.STOP; $('lr-hint').textContent = tx('b.mic.on');
    const it = (M().pendingLearn || [])[0], ln = learnL('learn a move', null, it ? SPECIES[byUid(it.u).sp].en + ', learn ' + mvName(parseMove(it.id))[0] + '!' : ''), line = ln ? ln.t : it ? nm(byUid(it.u)) + ', learn ' + mvName(parseMove(it.id))[0] : '';
    const res = await E.recognize(null, [line]);
    if (!$('lr-mic')) return;
    m.classList.remove('on'); m.innerHTML = E.MIC;
    if (res.err && E.FATAL.includes(res.err)) { E.RT.srBroken = true; learnDone(k); return; }
    if (!res.alts.length) {
      // AI 打分用不了（没网 / 额度 / 没密钥）：招式先学会，不卡在这里
      if (res.fail !== 'unheard' && E.aiDown && E.aiDown()) { E.toast(res.fail === 'engine' ? E.failHint(res) : tx('b.learn.ai')); learnDone(k); return; }
      $('lr-hint').textContent = E.failHint ? E.failHint(res) : tx('b.mic.again'); return;
    }
    if (E.bestScore(line, res.alts).score >= 45) learnDone(k); else $('lr-hint').textContent = tx('b.learn.again');
  }
  // 战斗结束后依次处理：学新招 → 进化
  function afterBattleQueue() {
    const pn = M().pendingNick;
    if (pn && pn.length && !B) { const u = pn.shift(); E.save(); if (byUid(u)) { nickSheet(u, 'queue'); return; } }
    if (learnNext()) return;
    evolveNext();
    skinNext();
  }

  async function foeFaint(b) {
    const f = foe(), sf = SPECIES[f.sp];
    $('b-foe').classList.add('faint');
    if (B3) B3.faint('foe');
    cue('foe', 'sad'); cue('me', 'cheer');
    msg(hx('b.tired', { name: spN(sf) }));
    shareXp(10 + f.lv * 8);
    const eb = $('b-exp'), cm = me(); if (eb && cm) eb.style.width = (cm.xp / xpNeed(cm.lv) * 100) + '%';
    E.save();
    // 先叫一声再念旁白：倒过来的话，旁白比下面的停顿长，叫声会拖到下一只上场才响。没有叫声的不多等
    const ms = window.MonCry ? await Promise.race([MonCry.play(f.sp, 'faint', { wait: 800 }), sleep(900).then(() => 0)]) : 0;
    if (ms) await sleep(ms);
    if (!live(b)) return;
    E.say(sf.en + ' is too tired to go on.');
    await sleep(1400);
    if (!live(b)) return;
    // 同一回合中毒或烧伤倒下，先换我方。没有替补时即使对手也全倒了仍算输。
    if (B.hp[me().uid] <= 0) {
      await myFaint(b, true);
      if (!live(b) || b.result) return;
    }
    if (B.fi + 1 < B.foes.length) {
      B.fi++;
      B.foeHp = stats(foe()).hp; B.stg.foe = newStages(); B.conf.foe = 0; B.fen = 0;
      // 冠军换怪兽也换规则
      if (B.rules && B.rules.rotate) { if (rule('talk')) B.energy = 3; E.toast(ruleText(ruleNow()), 'gold'); }
      await prep([spOf(foe())]);
      if (!live(b)) return;
      B.enter = 'foe';
      renderBattle();
      const n = SPECIES[foe().sp];
      msg(hx('b.in.next', { who: B.kind === 'trainer' ? trWho(B.trainer) : bossName(B.z), name: spN(n) }));
      $('b-foe').classList.add('appear');
      cue('foe', 'throw');
      if (B3) B3.enter('foe', true);
      await E.say(n.en + ', your turn!', undefined, 'm');
      if (!live(b)) return;
      window.MonCry?.play(n.id, 'cry');
      menu();
    } else win(b, false);
  }
  // 经验：出过场的拿全部；带着共学耳机的话，队伍里其他怪兽也拿一半
  function shareXp(xp) {
    B.used.forEach(u => { const mm = byUid(u); if (mm && B.hp[u] > 0) gainMonXp(mm, xp); });
    if (itemCount('expshare') > 0 && M().expShareOn !== false) B.team.forEach(u => { if (!B.used.has(u)) { const mm = byUid(u); if (mm && B.hp[u] > 0) gainMonXp(mm, Math.round(xp / 2), true); } });
  }
  async function myFaint(b, both) {
    const m = me();
    $('b-me').classList.add('faint');
    if (B3) B3.faint('me');
    // 最多等 0.8 秒，比下面的停顿短，不会拖到下一只上场。先停一下：快进时，还排着队的那声叫疼会和这声一起响
    window.MonCry?.stopAll();
    window.MonCry?.play(m.sp, 'faint', { wait: 800 });
    cue('me', 'sad'); cue('foe', 'cheer');
    msg(hx('b.down', { name: nm(m) }));
    m.st = null;
    await sleep(1300);
    if (!live(b)) return;
    const next = B.team.findIndex((u, k) => k !== B.ti && B.hp[u] > 0);
    if (next >= 0) {
      await prep([spOf(byUid(B.team[next]))]);
      if (!live(b)) return;
      B.ti = next; B.used.add(B.team[next]); B.stg.me = newStages(); B.conf.me = 0;
      B.enter = 'me';
      renderBattle();
      msg(hx('b.go', { name: nm(me()) }));
      $('b-me').classList.add('appear');
      cue('me', 'throw');
      if (B3) B3.enter('me', true);
      await E.say(nm(me()) + ', your turn!');
      if (!live(b)) return;
      window.MonCry?.play(me().sp, 'cry');
      if (!both) menu();
    } else lose(b);
  }

  // ---------- 收服 ----------
  // 真的收进来：给经验、进队伍（满了进箱子）、手册点亮、排队起名字、彩纸。扔回声球收服和神兽的三声呼唤共用
  async function keepFoe(b) {
    const f = foe(), sf = SPECIES[f.sp];
    shareXp(10 + f.lv * 8);
    const mon = newMon(f.sp, f.lv);
    mon.moves = f.moves.slice();
    if (f.shiny) { mon.shiny = true; (M().shinyDex = M().shinyDex || {})[f.sp] = 1; }
    mon.fr = 70;
    addMon(mon);
    B.caughtUid = mon.uid;
    if (!M().team.includes(mon.uid)) B.toBox = true;
    M().dex[f.sp] = 'caught';
    (M().pendingNick = M().pendingNick || []).push(mon.uid);
    M().caught = (M().caught || 0) + 1;
    E.qProg('catch', 1);
    E.jingle('catch', E.SFX.win); E.confetti(140);
    msg(hx('b.caught', { name: spN(sf), zh: zhOfL(sf) }));
    const said = E.say('Yes! ' + sf.en + ' is your new friend!'), res = picAt('#b-panel .b-result .big'), at0 = headOf(b, 'foe', f.sp);
    // 念完了它自己说一句（结算页出来了就挂在那张图上）
    if (window.MonTalk) Promise.resolve(said).then(() => { if (live(b)) mouth(b, 'foe', 'happy', { wait: MonTalk.RULE.WAIT, fallback: 'happy', at: () => (live(b) ? res() || at0() : null) }); });
    else window.MonCry?.play(f.sp, 'happy', { wait: true });
    E.save();
    await sleep(1200);
    return live(b);
  }
  // 给 legend-fight.js 用的：面板、说明条、出招这些都在这个文件里
  const legTools = b => ({
    $, E, panel, msg, menu, updHp, rest, center, cue, stats, me, foe, live: () => live(b), box: s => (B3 && B3.screenBox ? B3.screenBox(s) : null), sealed: () => { if (B3) B3.sealed(); }, glow: s => glowTurn(s), turn: t => { if (B) B.turn = t; },
    keep: () => keepFoe(b), win: () => win(b, true), leave: () => actions.bEnd(),
  });
  async function resolveCatch(score, b) {
    const f = foe(), sf = SPECIES[f.sp], max = stats(f).hp, sup = B.ball === 'superball';
    addItem(sup ? 'superball' : 'ball', -1);
    panel('');
    msg(hx(sup ? 'b.throw.s' : 'b.throw'));
    const ball = document.createElement('span');
    ball.className = 'proj ball';
    const arena = $('b-arena'), [x1, y1] = center('b-me'), [x2, y2] = center('b-foe');
    ball.style.left = x1 + 'px'; ball.style.top = y1 + 'px';
    cue('me', 'throw');
    arena.appendChild(ball); void ball.offsetWidth;
    ball.style.left = x2 + 'px'; ball.style.top = (y2 + 20) + 'px';
    if (B3) await B3.catchThrow(sup); else await sleep(500);
    if (!live(b)) return 'end';
    $('b-foe').classList.add('caught-in');
    ball.classList.add('wobble');
    // 收服的机会：体力越少越好收、咒语念得越清楚越好收；睡着 / 冻住 ×1.6，别的异常 ×1.3，金回声球 ×1.4，神兽难收
    const stBonus = f.st === 'slp' || f.st === 'frz' ? 1.6 : f.st ? 1.3 : 1;
    const p = (0.3 + 0.7 * (1 - Math.max(0, B.foeHp) / max)) * (score >= 85 ? 1.25 : score >= 55 ? 1 : 0.5) * (sup ? 1.4 : 1) * (sf.legend ? .35 : 1) * stBonus;
    const ok = Math.random() < p;
    // 回声球（海螺）里传出两声回声：两声都响完就收服了；不成的话第一声就停
    for (let k = 0; k < 2; k++) { E.SFX.tap(); if (B3) await B3.wobble(); else await sleep(600); if (!live(b)) return 'end'; if (!ok && k === 0) break; }
    if (ok) {
      ball.classList.remove('wobble'); ball.classList.add('sealed');
      if (B3) B3.sealed();
      if (!(await keepFoe(b)) || !live(b)) return 'end';
      win(b, true);
      return 'end';
    }
    ball.remove();
    $('b-foe').classList.remove('caught-in');
    if (B3) B3.breakOut();
    E.SFX.bad();
    msg(hx('b.free', { name: spN(sf) }) + hx(score < 55 && !b.task.mute ? 'b.free.say' : 'b.free.weak'));
    cue('me', 'sad');
    E.save();
    await rest(1200);
  }

  // ---------- 结算 ----------
  function win(b, caught) {
    B.turn = 'done'; glowTurn(null);
    const m = M(), z = B.z, w = E.W[z];
    const topLv = Math.max(...B.foes.map(f => f.lv));
    let coins = 8 + topLv * 2, badge = false;
    const lines = [];
    if (B.kind === 'trainer') coins += 6 + topLv;
    // 新教学的开场练三下（B.turns）：是课里的一步，不发金币（§3.1）；结算页只写赢了，不出金币、经验、等级这些老游戏的数
    const drill = !!B.turns;
    if (drill) coins = 0;
    if (B.kind === 'leader') {
      const first = !m.badges[z];
      m.badges[z] = 1;
      coins += first ? 40 : 10;
      if (first) { badge = true; m.balls += 3; lines.push(hx('b.win.badge', { isle: isleName(z) })); lines.push(hx('b.win.balls')); lines.push(hx('b.win.obey', { n: 20 + 10 * Object.keys(m.badges).length })); if (z + 1 < E.W.length) lines.push(hx('b.win.unlock', { isle: isleName(z + 1) })); }
    }
    E.S.coins += coins;
    B.result = caught ? 'caught' : 'win';
    writeBack();
    if (!drill) {
      lines.unshift(hx('b.win.coins', { n: coins }));
      lines.push(hx('b.win.xp', { n: 10 + topLv * 8 }) + (itemCount('expshare') > 0 && m.expShareOn !== false ? hx('b.win.share') : ''));
    }
    // 野生对战：这一片收服了几种；掉不掉幻彩（训练师、岛主、联赛不掉）
    if (B.kind === 'wild') {
      if (B.rand && B.hab) {
        const ad = areaDex(z, [B.hab]).sections[0], left = ad.total - ad.n;
        const hab = noEmo(tx('w.md.hab.' + (ad.hab === 'cave' || ad.hab === 'water' ? ad.hab : 'grass')));
        lines.push(hx(left > 0 ? 'b.md.line.left' : ad.claimed ? 'b.md.line' : 'b.md.line.done', { hab, n: ad.n, m: ad.total, k: left }));
      }
      if (!B.leg) skinDrop(foe(), caught ? B.caughtUid : null);   // 神兽一定收服，不再另外掷幻彩
    }
    E.gainXp(15 + topLv);
    B.used.forEach(u => befriend(byUid(u), B.kind === 'wild' ? 1 : 3));
    m.wins = (m.wins || 0) + 1;
    E.qProg('battle', 1);
    const newDay = E.markToday();
    E.save(); E.renderTop();
    if (!caught) { E.jingle(badge ? 'badge' : 'win', E.SFX.win); E.confetti(B.kind === 'leader' ? 200 : 90); }
    E.music('victory');   // 号角放完接着放结算画面的音乐
    if (B3 && B3.finale) B3.finale('me');   // 镜头转到自己的怪兽身上（不然它在面板外面，画面里只有一块空地）
    msg(caught ? hx(B.toBox ? 'b.win.box' : 'b.win.team') : B.kind === 'leader' ? hx('b.win.leader', { who: bossName(z) }) : B.kind === 'trainer' ? (B.turns && E.teach ? E.esc(E.teach.t('br.win', { who: trWho(B.trainer) })) : hx('b.win.trainer', { who: trWho(B.trainer) })) : '');   // 野外打赢：大字已经写着「胜利」，说明条不再说一遍；开场练三下：博士夸一句（新教学的字，不分男女）
    cue('me', 'cheer'); cue('foe', 'sad');
    // 打赢了：镜头转到自己这只身上，它说一句（收服的那次是刚收下的那只说，见 keepFoe；以前这里没有叫声，没录音就照旧没有）
    if (!caught && !drill && window.MonTalk) setTimeout(() => { if (live(b)) mouth(b, 'me', 'happy', { wait: MonTalk.RULE.WAIT, fallback: null }); }, MonTalk.RULE.WIN);
    // 开场练三下：不出结算页（没有金币、经验，「胜利」和「继续冒险」也不用点）——博士夸一句、撒彩纸，2.2 秒后自己接着往岛门口走
    if (drill && B.onEnd) {
      panel('');
      const b0 = B;
      setTimeout(() => { if (B === b0) actions.bEnd(); E.checkAch(); }, 2200);
      return;
    }
    panel(resHTML(caught ? 'caught' : B.kind === 'leader' ? 'leader' : drill ? 'drill' : 'win', hx(caught ? 'b.res.caught' : B.kind === 'leader' ? 'b.res.leader' : 'b.win'), lines,
      B.onEnd ? '<button class="btn" data-act="bEnd" data-focus>' + hx('b.res.go') + '</button>'
        : (B.kind === 'wild' ? '<button class="btn" data-act="mWild" data-z="' + z + '">' + hx('b.res.again') + '</button>' : '') + '<button class="btn ghost" data-act="bHome">' + hx('b.res.home') + '</button>'), 'res');
    growXp();
    if (newDay && !E.teach) setTimeout(() => E.toast(tx('b.streak', { n: E.S.streak }), 'gold'), 900);   // 新教学不数连续打卡（§3.1）
    setTimeout(() => { E.checkAch(); afterBattleQueue(); }, 1300);
  }
  // 结算：奖杯（收服了就是那只怪兽）+ 大字 → 得到了什么，一行一样 → 这一场新学的词 → 出过场的怪兽的经验条（从开战时的样子长到现在）→ 按钮
  // 中间放不下自己滚，按钮一直在最下面
  function resHTML(k, title, lines, btns) {
    const art = k === 'caught' ? svgMon(foe()) : k === 'leader' ? UICO.medal : k === 'lose' ? UICO.moon : UICO.cup;
    const drill = k === 'drill'; if (drill) k = 'win';   // 开场练三下：和赢了一样，只是不出经验条（名字 + Lv）
    const row = (l, i) => { const m = /^([^\p{L}\p{N}<“"(（+＋]+)([\s\S]*)$/u.exec(l); return '<li style="--i:' + i + '">' + (m ? '<i>' + m[1].trim() + '</i> ' : '') + '<span>' + (m ? m[2] : l) + '</span></li>'; };
    // 经验条：出过场的（最多 3 只，现在这只排最前）
    const used = [me()].concat([...B.used].map(byUid)).filter((m, i, a) => m && a.indexOf(m) === i).slice(0, 3);
    const xp = k === 'lose' || drill ? '' : '<div class="res-exps">' + used.map(m => {
      const x = B.x0[m.uid] || { lv: m.lv, p: 0 }, up = m.lv > x.lv, p = Math.min(100, m.xp / xpNeed(m.lv) * 100);
      return '<div class="res-exp' + (up ? ' up' : '') + '"><span class="re-pic" aria-hidden="true">' + svgMon(m) + '</span><div><span>' + E.esc(nm(m)) + ' <small>Lv ' + m.lv + '</small>' + (up ? '<em>▲</em>' : '') + '</span><div class="xpbar" title="' + hx('b.xp') + '"><i data-p="' + p.toFixed(1) + '" style="width:' + (E.reduced ? p : up ? 0 : x.p * 100).toFixed(1) + '%"></i></div></div></div>';
    }).join('') + '</div>';
    return '<div class="b-result r-' + k + '"><div class="res-top"><span class="res-rays" aria-hidden="true"></span><div class="big" aria-hidden="true">' + art + '</div><b>' + title + '</b></div>' +
      '<div class="res-mid"><ul class="res-rows">' + lines.map(row).join('') + '</ul>' + newWordsHTML() + xp + '</div><div class="say-row">' + btns + '</div></div>';
  }
  function growXp() { setTimeout(() => document.querySelectorAll('#b-panel .res-exp .xpbar i').forEach(i => { i.style.width = i.dataset.p + '%'; }), 420); }
  // 先教再考：这一场新学的词在结算页再亮一遍（最多 4 个；点一下再听，走 game.js 的 sayText）
  function newWordsHTML() {
    const L = ((B && B.newW) || []).slice(0, 4);
    if (!L.length) return '';
    return '<div class="res-new" id="b-new"><small>' + hx('b.res.new') + '</small><div class="res-new-l">' + L.map(w => '<button class="res-w" data-act="sayText" data-t="' + E.esc(w.t) + '">' +
      (w.em ? '<i>' + w.em + '</i>' : '') + '<b>' + (E.lang ? E.ruby(w.t) : E.esc(w.t)) + '</b>' + (w.m ? '<span>' + E.esc(w.m) + '</span>' : '') + '</button>').join('') + '</div></div>';
  }
  function lose() {
    B.turn = 'done'; B.result = 'lose'; glowTurn(null);
    if (B3 && B3.finale) B3.finale('foe');
    writeBack();
    E.jingle('lose'); E.music(null);
    if (B.leg) B.leg.lost(B);
    msg(hx('b.lose'));
    cue('me', 'sad'); cue('foe', 'cheer');
    panel(resHTML('lose', B.leg ? B.leg.txt('lose.t') : hx('b.lose.t'), [B.leg ? B.leg.txt('lose.p') : hx('b.lose.p')], B.onEnd ? '<button class="btn" data-act="bEnd" data-focus>' + (B.leg ? B.leg.txt('lose.go') : hx('b.lose.go')) + '</button>' : '<button class="btn" data-act="bHome">' + hx('b.res.home') + '</button>'), 'res');
  }
  // 战斗里用道具：回复体力或治异常状态，用掉这一回合
  function usePotion(id) {
    id = id || 'potion';
    if (!B || B.turn !== 'me' || itemCount(id) <= 0) return;
    const b = B, m = me(), max = stats(m).hp, it = ITEMS[id];
    if (it.heal ? B.hp[m.uid] <= 0 || B.hp[m.uid] >= max : !(STATUS_HEAL[id] || []).includes(m.st)) return;
    E.closeModal();
    B.turn = 'busy';
    round(b, Object.assign(async () => {
      addItem(id, -1);
      panel('');
      if (it.heal) {
        const heal = Math.max(20, Math.round(max * it.heal));
        B.hp[m.uid] = Math.min(max, B.hp[m.uid] + heal);
        msg(hx('b.potion.hp', { item: label(it), name: nm(m) }));
        pop('b-me', '+' + heal, 'heal');
      } else { m.st = null; msg(hx('b.potion.st', { item: label(it), name: nm(m) })); }
      E.SFX.coin();
      if (B3) B3.heal('me');
      updHp(); writeBack();
      await rest(1100);
    }, { priority: true }));
  }
  // 进化排队保存在存档里：就算中途离开战斗，回到基地也会补上进化动画
  function evolveNext() {
    const pend = M().pendingEvo || [];
    if (!pend.length || !$('modal').hidden) return;
    const u = pend.shift(); E.save();
    const mon = byUid(u), ev = mon && lvEvo(mon);
    if (!ev) { evolveNext(); return; }
    if (window.EchoRideLearn && EchoRideLearn.evoAsk(mon, ev.to, () => evolveTo(mon, ev.to), () => { mon.noEvo = ev.to; E.save(); afterBattleQueue(); })) return;   // 长大了就背不动人的：先问一声
    evolveTo(mon, ev.to);
  }
  function evolveTo(mon, toId) {
    const from = SPECIES[mon.sp], to = SPECIES[toId];
    if (window.EchoRide) EchoRide.force('evo');   // 正骑着的那只要长大：先下地
    if (window.Mon3D && Mon3D.preload) Mon3D.preload([toId]);
    E.openModal('<h2>' + hx('b.evo.t', { name: spN(from) }) + '</h2><div class="evo-stage"><div class="evo-old">' + svg(mon.sp) + '</div><div class="evo-new">' + svg(toId) + '</div></div>' +
      '<p id="evo-t">' + hx('b.evo.p', { name: label(from) }) + '</p><button class="btn sun wide" data-act="mEvoOk" id="evo-ok" hidden>' + hx('b.evo.ok') + '</button>', { locked: true });
    E.say('Look! ' + from.en + ' is growing up!');
    E.music('evolve');
    mon.sp = toId; delete mon.noEvo;
    M().dex[toId] = 'caught';
    M().evolved = (M().evolved || 0) + 1;
    E.save();
    setTimeout(() => {
      const st = document.querySelector('.evo-stage'); if (st) st.classList.add('done');
      const t = $('evo-t'); if (t) t.innerHTML = hx('b.evo.done', { from: spN(from), to: spN(to), zh: zhOfL(to) });
      const ok = $('evo-ok'); if (ok) ok.hidden = false;
      E.jingle('levelup', E.SFX.win); E.confetti(180); if (window.EchoRideLearn) EchoRideLearn.grew(mon);
      const said = E.say(from.en + ' has grown up! Say hello to ' + to.en + '!');
      if (window.MonTalk) Promise.resolve(said).then(() => MonTalk.say(toId, 'greet', { where: 'modal', at: picAt('#modal .evo-stage.done .evo-new'), wait: MonTalk.RULE.WAIT, fallback: null }));   // 它自己应一声
      E.checkAch();
    }, 2600);
  }

  // ---------- 怪兽详情 ----------
  function moveCard(mv) {
    const nm = mvName(mv);
    const tier = (I18N ? I18N.raw('b.tier') || [] : [])[mv.tier] || '';
    return '<span class="mv-card" style="--tc:' + TYPES[mv.type].color + '"><span class="mv-ico">' + TICON[mv.type] + '</span><b>' + (E.lang ? mvH(nm) : nm[0]) + '</b><small>' + [zhL({ zh: nm[1], en: nm[0], c: 'move' }) || '', label(TYPES[mv.type]), mv.sup ? mv.sup.desc : tier].filter(Boolean).map(x => E.esc(x)).join(' · ') + '</small></span>';
  }
  // 详情页里的「🎨 幻彩」一行：原色 + 六个色块；有的点一下穿上 / 脱下，没有的写着价钱、点了问要不要买
  function skinRow(mon, back) {
    const own = skinsOf(famOf(mon)), bk = back ? ' data-back="' + back + '"' : '';
    const sw = (id) => {
      const k = SKINS[id], has = own.includes(id), on = mon.skin === id, nmx = E.esc(skinName(id));
      return '<button class="sk-b' + (on ? ' on' : '') + (has ? '' : ' lock') + '" data-act="mSkin" data-u="' + mon.uid + '" data-k="' + id + '"' + bk + ' aria-pressed="' + (on ? 'true' : 'false') + '" aria-label="' + (has ? nmx : E.esc(tx('b.sk.lock', { name: skinName(id), n: k.price }))) + '"><i style="--sk:' + k.mid + ';--skd:' + k.dark + ';--skl:' + k.light + '"></i><span>' + nmx + '</span><small>' + (has ? (on ? '✓' : '&nbsp;') : '🪙' + k.price) + '</small></button>';
    };
    return '<div class="sk-row" id="sk-row"><h3 class="pc-h">' + hx('b.sk.row') + '</h3><div class="sk-sw"><button class="sk-b' + (mon.skin ? '' : ' on') + '" data-act="mSkin" data-u="' + mon.uid + '" data-k=""' + bk + ' aria-pressed="' + (mon.skin ? 'false' : 'true') + '"><i class="orig"></i><span>' + hx('b.sk.orig') + '</span><small>' + (mon.skin ? '&nbsp;' : '✓') + '</small></button>' + SKIN_IDS.map(sw).join('') + '</div><p class="tip">' + hx('b.sk.hint') + '</p></div>';
  }
  function skinTap(u, k, back) {
    const mon = byUid(u); if (!mon || mon.egg) return;
    if (!k) { if (mon.skin) { wearSkin(mon, null); E.toast(tx('b.sk.off.toast', { name: nm(mon) })); } }
    else if (skinsOf(famOf(mon)).includes(k)) {
      if (mon.skin === k) { wearSkin(mon, null); E.toast(tx('b.sk.off.toast', { name: nm(mon) })); } else { wearSkin(mon, k); E.toast(tx('b.sk.worn.toast', { name: nm(mon), skin: skinName(k) })); }
    } else {
      const sk = SKINS[k];
      if (E.S.coins < sk.price) { E.toast(tx('b.sk.need', { n: sk.price - E.S.coins })); return; }
      const bk = back ? ' data-back="' + back + '"' : '';
      E.openModal('<div class="sum-top"><span class="sum-pic">' + svgMon({ sp: mon.sp, skin: k }) + '</span><div><h2>' + hx('b.sk.buy.t') + '</h2><p>' + hx('b.sk.buy.p', { n: sk.price, name: skinName(k) }) + '</p><p class="tip">' + hx('b.sk.buy.have', { n: E.S.coins }) + '</p></div></div>' +
        '<div class="row"><button class="btn sun" data-act="mSkinBuy" data-u="' + u + '" data-k="' + k + '"' + bk + ' data-focus>' + hx('b.sk.buy.yes') + '</button><button class="btn ghost" data-act="mSum" data-u="' + u + '"' + bk + '>' + hx('b.sk.buy.no') + '</button></div>');
      return;
    }
    summarySheet(u, back);
  }
  function summarySheet(u, back) {
    const mon = byUid(u); if (!mon) return;
    if (mon.egg) { E.openModal('<div class="sum-top"><span class="sum-pic">' + EGG_SVG + '</span><div><h2>' + hx('b.egg', { w: T_('ui', 'Egg') }) + '</h2><p>' + hx(eggHint(mon)) + '</p><p class="tip">' + hx('b.egg.tip') + '</p></div></div><button class="btn ghost wide" data-act="' + (back || 'mTeam') + '">' + hx('b.back') + '</button>'); return; }
    ensureMoves(mon);
    const s = SPECIES[mon.sp], st = stats(mon), hp = curHp(mon), esc = E.esc;
    const bar = (k, v, max) => '<div class="sum-stat"><span>' + k + '</span><b>' + v + '</b><i><em style="width:' + Math.min(100, v / max * 100) + '%"></em></i></div>';
    const nextEvo = (s.evo || []).map(e => e.lv ? tx('b.sum.evoLv', { lv: e.lv, name: spN(SPECIES[e.to]) }) : label(D.STONES[e.item]) + ' → ' + spN(SPECIES[e.to])).join(tx('b.sep.semi'));
    const nextMoves = learnset(s).filter(([l, id]) => l > mon.lv && !mon.moves.includes(id)).slice(0, 2).map(([l, id]) => 'Lv ' + l + ' ' + mvN(mvName(parseMove(id)))).join(tx('b.sep.comma'));
    const talked = (M().talked || {})[mon.uid] === E.dayStr(), dz = gloss({ zh: s.dexZh, en: s.dexEn });
    E.openModal('<div class="sum-top"><span class="sum-pic">' + svgMon(mon) + '</span><div><h2>' + (mon.shiny ? '✨' : '') + nm(mon) + ' <small>' + subName(mon) + '</small></h2>' +
      '<div class="sum-fr">' + hx('b.fr') + ' ' + heartsHTML(mon) + ' <button class="btn small ' + (talked ? 'ghost' : 'sun') + '" data-act="mTalk" data-u="' + mon.uid + '">' + hx(talked ? 'b.talk.done' : 'b.talk.go') + '</button> <button class="btn small ghost" data-act="mNick" data-u="' + mon.uid + '">' + hx('b.nick.btn') + '</button></div><div class="chips">' + chips(mon.sp) + '<span class="lvchip">Lv ' + mon.lv + '</span>' + (mon.st ? '<span class="st-chip" style="--sc:' + STATUS[mon.st].color + '">' + esc(label(STATUS[mon.st])) + '</span>' : '') + '</div>' +
      '<small>' + (mon.lv >= 100 ? hx('b.sum.max') : hx('b.sum.xp', { a: mon.xp, b: xpNeed(mon.lv) })) + '</small><div class="xpbar"><i style="width:' + (mon.xp / xpNeed(mon.lv) * 100) + '%"></i></div></div></div>' +
      '<div class="sum-stats">' + bar(hx('b.sum.hp'), hp + '/' + st.hp, st.hp) + bar(hx('b.sum.atk'), st.atk, 250) + bar(hx('b.sum.def'), st.def, 250) + bar(hx('b.sum.spd'), st.spd, 250) + '</div>' +
      skinRow(mon, back) + (window.EchoRideLearn ? EchoRideLearn.cardHTML(mon) : '') +
      '<h3 class="pc-h">' + hx('b.sum.moves') + '</h3><div class="sum-moves">' + mon.moves.map(id => moveCard(parseMove(id))).join('') + '</div>' +
      (nextMoves ? '<p class="tip">' + hx('b.sum.next', { list: nextMoves }) + '</p>' : '') + (nextEvo ? '<p class="tip">' + hx('b.sum.evo', { list: nextEvo }) + '</p>' : '') +
      dexText(s, '') +
      '<button class="btn ghost wide" data-act="' + (back || 'mTeam') + '">' + hx('b.back') + '</button>');
  }

  // ---------- 英文昵称 ----------
  // 按属性推荐几个英文名字，也可以自己输入
  const NICKS = {
    fire: ['Blaze', 'Sunny', 'Ember', 'Chilli'], water: ['Bubbles', 'Splash', 'Ocean', 'Wave'], grass: ['Leafy', 'Mint', 'Clover', 'Bean'], spark: ['Zippy', 'Flash', 'Bolt', 'Buzz'],
    ice: ['Snowy', 'Frosty', 'Icy', 'Crystal'], rock: ['Rocky', 'Pebble', 'Stone', 'Boulder'], ground: ['Sandy', 'Dusty', 'Digger', 'Muddy'], flying: ['Sky', 'Feather', 'Breezy', 'Wings'],
    bug: ['Buggy', 'Beetle', 'Dotty', 'Wiggle'], poison: ['Violet', 'Plum', 'Grape', 'Stinky'], psychic: ['Dream', 'Moony', 'Wonder', 'Star'], ghost: ['Boo', 'Shadow', 'Misty', 'Spooky'],
    dark: ['Midnight', 'Ninja', 'Coal', 'Shade'], steel: ['Iron', 'Tin', 'Bolty', 'Robo'], dragon: ['Drago', 'Legend', 'Ace', 'Scales'], fight: ['Champ', 'Punchy', 'Rocky', 'Hero'], normal: ['Buddy', 'Coco', 'Teddy', 'Lucky'],
  };
  let nickCtx = null;
  function nickSheet(u, then) {
    const mon = byUid(u); if (!mon) { if (then === 'queue') afterBattleQueue(); return; }
    const s = SPECIES[mon.sp], pool = [...new Set((NICKS[s.type] || []).concat(NICKS.normal, ['Momo', 'Pepper', 'Cookie', 'Max']))].slice(0, 8);
    nickCtx = { u, then, name: '' };
    E.openModal('<div class="sum-top"><span class="sum-pic">' + svgMon(mon) + '</span><div><h2>' + hx('b.nick.t', { name: '\u0001' }).replace('\u0001', () => '<span style="white-space:nowrap">' + E.esc(nm(mon)) + '</span>') + '</h2><p>' + hx('b.nick.p') + '</p></div></div>' +
      '<div class="nm-grid">' + pool.map(n => '<button class="btn ghost nm" data-act="mNickPick" data-n="' + n + '">' + n + '</button>').join('') + '</div>' +
      '<div class="nm-own"><input id="nick-in" maxlength="10" placeholder="' + hx('b.nick.ph') + '" autocomplete="off" autocapitalize="words" spellcheck="false"><button class="btn sun" data-act="mNickOwn">' + hx('b.ok') + '</button></div><small class="tip" id="nick-tip">' + hx('b.nick.tip') + '</small>' +
      '<div class="row"><button class="btn ghost" data-act="mNickSkip">' + (mon.nick ? hx('b.nick.keep') : hx('b.nick.use', { name: spN(s) })) + '</button>' + (mon.nick ? '<button class="btn ghost" data-act="mNickClear">' + hx('b.nick.clear', { name: s.en }) + '</button>' : '') + '</div>', { locked: true });
    // 弹出软键盘以后（横屏时屏幕只剩一小条），输入框要留在看得见的地方
    const inp = $('nick-in'); if (inp) inp.addEventListener('focus', () => setTimeout(() => { if (inp.isConnected) inp.scrollIntoView({ block: 'center' }); }, 300));
  }
  function nickSay(name) {
    if (!nickCtx) return;
    const mon = byUid(nickCtx.u); if (!mon) return;
    nickCtx.name = name;
    if (E.teach && E.teach.mute()) return nickDone(true);
    // 介绍新伙伴要填刚选的名字，不能让 learnLine 从学过的句子里另挑一句。
    const C = E.teach && EchoTeach.course, id = C && C.concept('this.is')[0];
    if (E.teach && !id) return nickDone(true);
    const ln = id ? { t: C.get(id).t.replace('{NAME}', name), mean: TeachMean.gap(TeachMean.trim(EchoTeach.mean.of(id)).replace('{NAME}', name)) } : learnL('your name is', null, 'Your name is ' + name + '!');
    const line = ln ? ln.t : 'Your name is ' + name + '!', sr = E.speakMode() === 'sr';
    nickCtx.line = line;
    E.openModal('<div class="sum-top"><span class="sum-pic">' + svgMon(mon) + '</span><div><h2>' + name + '</h2><p>' + hx('b.nick.say') + '</p></div></div><div class="say-text" id="nick-say">' + E.wordsHTML(line) + '</div>' + meanHTML(ln) +
      '<button class="spk mini" data-act="mNickHear" aria-label="' + hx('b.hear') + '">' + E.SPK + '</button>' +
      (sr ? '<button class="mic" id="nick-mic" data-act="mNickMic">' + E.MIC + '</button><div class="mic-hint" id="nick-hint">' + hx('b.mic.say') + '</div>' : '<button class="btn leaf wide" data-act="mNickGo">' + hx('b.said') + '</button>') +
      '<button class="link" data-act="mNickBack">' + hx('b.nick.back') + '</button>', { locked: true });
    E.say(line);
  }
  function nickDone(ok, spoken) {
    const c = nickCtx; nickCtx = null;
    const mon = c && byUid(c.u);
    if (mon && ok && c.name) {
      mon.nick = c.name === SPECIES[mon.sp].en ? undefined : c.name;
      befriend(mon, 5);
      if (!E.teach || spoken) E.S.stats.spoken = (E.S.stats.spoken || 0) + 1;
      E.save(); E.SFX.win();
      E.toast('💖 ' + (mon.nick ? tx('b.nick.done', { name: mon.nick }) : tx('b.nick.orig')), 'gold');
      E.say(nm(mon) + '!');
    }
    E.closeModal();
    if (c && c.then === 'queue') setTimeout(afterBattleQueue, 300);
    else if (c && c.then) summarySheet(c.u);
    E.renderHome && E.renderHome();
  }
  async function nickMic() {
    if (!nickCtx) return;
    if (E.RT.listening) { E.stopListening(); return; }
    const c = nickCtx, line = c.line, m = $('nick-mic'); m.classList.add('on');
    const res = await E.recognize(() => {}, [line]);
    m.classList.remove('on');
    if (nickCtx !== c) return;
    const r = res.alts.length && E.bestScore(line, res.alts);
    if (E.teach && (r || !res.fail || res.fail === 'unheard')) {
      // 只念句型也可能带 Is、Es 这样的名字。中日文夹着拉丁字母，整句完全对上也可能分数很低。
      const words = s => s.normalize('NFKC').toLowerCase().match(/[\p{sc=Latin}\d]+|\p{L}/gu) || [];
      const heard = words(r && r.heard || ''), target = words(line), count = a => a.filter(w => w === c.name.toLowerCase()).length;
      const named = count(heard) >= count(target);
      if (named && (r.score >= 45 || heard.join(' ') === target.join(' '))) return nickDone(true, true);
      if (c.retry) return nickDone(true);
      c.retry = true;
      $('nick-hint').textContent = named ? tx('b.score.again', { n: r.score }) : tx('b.nick.miss'); return;
    }
    if (!res.alts.length) {
      if (res.fail !== 'unheard' && E.aiDown && E.aiDown()) { E.toast(res.fail === 'engine' ? E.failHint(res) : tx('b.nick.ai')); nickDone(true); return; }
      $('nick-hint').textContent = E.failHint ? E.failHint(res) : tx('b.mic.again'); return;
    }
    if (r.score >= 45) nickDone(true); else $('nick-hint').textContent = tx('b.score.again', { n: r.score });
  }

  // ---------- 每天和怪兽说说话：亲密度 ----------
  const TALKS = [
    n => 'Good morning, ' + n + '! You are my friend.', n => n + ", let's play together!", n => 'You are so brave, ' + n + '!', n => 'Thank you for your help, ' + n + '.',
    n => 'I like you very much, ' + n + '!', n => n + ', you did a great job today!', n => "Don't worry, " + n + ". I'm here.", n => n + ', are you hungry? Let me get some food.',
  ];
  const MOOD = k => ((I18N && I18N.raw('b.mood')) || [])[k] || '';   // 按亲密度（0–5 颗心）它的样子
  let talkCtx = null;
  function talkSheet(u, then) {
    const mon = byUid(u); if (!mon || mon.egg) return;
    const today = E.dayStr(), done = (M().talked || {})[u] === today;
    if (done) { E.openModal('<div class="sum-top"><span class="sum-pic">' + svgMon(mon) + '</span><div><h2>' + nm(mon) + '</h2><p>' + E.esc(MOOD(hearts(mon))) + '</p><p>' + hx('b.fr') + ' ' + heartsHTML(mon) + '</p><p class="tip">' + hx('b.talk.later') + '</p></div></div><button class="btn ghost wide" data-act="' + (then ? 'mTalkBack' : 'close') + '" data-u="' + u + '">' + hx('b.okay') + '</button>'); talkCtx = { u, then }; petTalk(mon, 'greet'); return; }
    const k = (new Date().getDate() + (SPECIES[mon.sp].sd || 0)) % TALKS.length, ln = learnL('talk:' + k, null, TALKS[k](nm(mon)));   // 别的课：翻好的那句，没有就换成这座岛课程里的一句
    const line = ln ? ln.t : TALKS[k](nm(mon)), sr = E.speakMode() === 'sr';
    talkCtx = { u, then, line };
    // b.talk.p 的 {h} 是爱心的 HTML（heartsHTML），所以用 tx 不用 hx；字表里这句没有要转义的字
    E.openModal('<div class="sum-top"><span class="sum-pic">' + svgMon(mon) + '</span><div><h2>' + hx('b.talk.t', { name: nm(mon) }) + '</h2><p>' + tx('b.talk.p', { h: heartsHTML(mon) }) + '</p></div></div>' +
      '<div class="say-text" id="talk-say">' + E.wordsHTML(line) + '</div>' + meanHTML(ln) + '<button class="spk mini" data-act="mTalkHear" aria-label="' + hx('b.hear') + '">' + E.SPK + '</button>' +
      (sr ? '<button class="mic" id="talk-mic" data-act="mTalkMic">' + E.MIC + '</button><div class="mic-hint" id="talk-hint">' + hx('b.mic.say') + '</div>' : '<button class="btn leaf wide" data-act="mTalkGo">' + hx('b.said') + '</button>') +
      '<button class="btn ghost wide" data-act="' + (then ? 'mTalkBack' : 'close') + '" data-u="' + u + '">' + hx('b.talk.no') + '</button>');
    E.say(line);
  }
  function talkDone() {
    const c = talkCtx, mon = c && byUid(c.u); if (!mon) return;
    (M().talked = M().talked || {})[c.u] = E.dayStr();
    const before = hearts(mon);
    befriend(mon, 12);
    E.S.stats.spoken = (E.S.stats.spoken || 0) + 1; E.qProg('spoken', 1);
    E.save(); E.SFX.ok(3);
    Promise.resolve(E.say(nm(mon) + '!')).then(() => petTalk(mon, 'happy', { fallback: 'happy' }));
    E.openModal('<div class="sum-top"><span class="sum-pic">' + svgMon(mon) + '</span><div><h2>' + nm(mon) + '</h2><p>' + E.esc(MOOD(hearts(mon))) + '</p><p>' + hx('b.fr') + ' ' + heartsHTML(mon) + (hearts(mon) > before ? ' <b>+1 ♥</b>' : '') + '</p>' +
      (hearts(mon) >= 4 ? '<p class="tip">' + hx('b.talk.close') + '</p>' : '') + '</div></div><button class="btn wide" data-act="' + (c.then ? 'mTalkBack' : 'close') + '" data-u="' + c.u + '">' + hx('b.talk.ok') + '</button>');
  }
  async function talkMic() {   // 它应的那句在 talkDone：要玩家开口的这一步，它一声不出
    const c = talkCtx; if (!c) return;
    if (E.RT.listening) { E.stopListening(); return; }
    const m = $('talk-mic'); m.classList.add('on');
    const res = await E.recognize(() => {}, [c.line]);
    m.classList.remove('on');
    if (!res.alts.length) { $('talk-hint').textContent = E.failHint ? E.failHint(res) : tx('b.mic.again'); return; }
    const r = E.bestScore(c.line, res.alts);
    if (r.score >= 45) talkDone(); else $('talk-hint').textContent = tx('b.score.again', { n: r.score });
  }

  // ---------- 怪兽幼儿园和蛋 ----------
  // 放两只有相同属性的怪兽在怪兽幼儿园，走一段路就会有蛋；蛋放在队伍里走路会孵出来
  const eggSteps = id => 250 + (SPECIES[id].rarity || 1) * 100;
  const eggHint = mon => mon.steps > eggSteps(mon.sp) * .6 ? 'b.egg.far' : mon.steps > 80 ? 'b.egg.mid' : 'b.egg.near';   // 字表的键
  function makeEgg(id) { const b = baseOf(id); return { uid: 'e' + Date.now().toString(36) + rnd(1e6).toString(36), sp: b, egg: true, steps: eggSteps(b), lv: 5, xp: 0 }; }
  function giveEgg(id) { const egg = makeEgg(id); addMon(egg); E.save(); return egg; }
  const day = () => (M().day = M().day || { mons: [], steps: 0, egg: false });
  const canBreed = (a, b) => a && b && !SPECIES[a.sp].legend && !SPECIES[b.sp].legend && SPECIES[a.sp].types.some(t => SPECIES[b.sp].types.includes(t));
  // 旧档的亲本可能都被接走了，空园用奶奶首次送的蛋。
  const eggFamily = d => d.mons.length ? baseOf(d.mons[rnd(d.mons.length)].sp) : 'moonbunny';
  const dayGrowth = (d, mon) => Math.floor(Math.max(0, d.steps - (mon.dayStart || 0)) / 100);
  function daycareSheet() {
    const d = day(), gained = mon => dayGrowth(d, mon);
    const slots = d.mons.map((mon, i) => '<div class="mrow"><span class="mrow-svg">' + svgMon(mon) + '</span><div class="mrow-i"><b>' + nm(mon) + '</b> <small>Lv ' + mon.lv + (gained(mon) ? ' → Lv ' + Math.min(100, mon.lv + gained(mon)) : '') + '</small> ' + heartsHTML(mon) + '</div><div class="mrow-b"><button class="btn small" data-act="mDayTake" data-i="' + i + '">' + hx('b.day.take') + '</button></div></div>').join('');
    const pair = d.mons.length === 2 ? '<p class="tip">' + hx(canBreed(d.mons[0], d.mons[1]) ? 'b.day.good' : 'b.day.bad') + '</p>' : '';
    const room = d.mons.length < 2, can = teamMons().filter(able).length > 1;
    const pick = room ? teamMons().filter(x => !x.egg).map(mon => monRow(mon, '<button class="btn small sun" data-act="mDayLeave" data-u="' + mon.uid + '"' + (anyAlive(mon.uid) ? '' : ' disabled') + '>' + hx('b.day.leave') + '</button>', true)).join('') : '';
    E.openModal('<h2>' + hx('b.day.t') + '</h2><p>' + hx('b.day.p') + '</p>' +
      (d.egg ? '<div class="ach"><span class="ae">🥚</span><div style="flex:1"><b>' + hx('b.day.egg') + '</b><small>' + hx('b.day.egg.s') + '</small></div><button class="btn small sun" data-act="mDayEgg">' + hx('b.day.eggTake') + '</button></div>' : '') +
      '<h3 class="pc-h">' + hx('b.day.in', { n: d.mons.length }) + '</h3>' + (slots || '<p class="tip">' + hx('b.day.none') + '</p>') + pair +
      (room ? '<h3 class="pc-h">' + hx('b.day.pick') + '</h3>' + (can ? '' : '<p class="tip">' + hx('b.day.keep') + '</p>') + pick : '') +
      '<button class="btn ghost wide" data-act="close">' + hx('b.day.thanks', { w: T_('ui', 'Thank you!') }) + '</button>');
  }
  function dayLeave(u) {
    const m = M(), d = day(), mon = byUid(u);
    if (!mon || mon.egg || d.mons.length >= 2 || !m.team.includes(u) || !anyAlive(u)) return;
    m.team = m.team.filter(x => x !== u); m.box = m.box.filter(x => x.uid !== u);
    if (!d.mons.length) d.steps = 0;
    mon.dayStart = d.steps; d.mons.push(mon);
    E.save(); E.SFX.tap(); E.say('Please take care of ' + nm(mon) + '!');
    daycareSheet();
  }
  function dayTake(i) {
    const d = day(), mon = d.mons[i]; if (!mon) return;
    const up = dayGrowth(d, mon), was = nm(mon);
    delete mon.dayStart;
    let grew = 0;
    if (up) { mon.lv = Math.min(100, mon.lv + up); if (mon.lv === 100) mon.xp = xpNeed(100); mon.hp = null; }
    // 等级到了就在幼儿园里长大（2026-12-22）：接回来的就是长大的样子，一次可能长两段，路过的那一种手册也点亮。送去的时候等级就够的，没涨级也长
    for (let ev; (ev = lvEvo(mon)) && SPECIES[ev.to] && grew < 3; grew++) { mon.sp = ev.to; mon.hp = null; M().dex[ev.to] = 'caught'; M().evolved = (M().evolved || 0) + 1; }
    if (up || grew) learnAt(mon, mon.lv);
    d.mons.splice(i, 1); if (!d.mons.length) d.steps = 0;
    addMon(mon); E.save(); E.SFX.coin();
    E.toast(up ? tx('b.day.backLv', { name: nm(mon), lv: mon.lv }) : tx('b.day.back', { name: nm(mon) }), 'gold');
    if (grew) { E.toast('🎉 ' + tx('b.pc.grown', { mon: was }), 'gold'); E.confetti(120); E.checkAch(); }
    daycareSheet();
  }
  function dayEgg() {
    const d = day(); if (!d.egg) return;
    const sp = d.eggSp || eggFamily(d);
    d.egg = false; delete d.eggSp;
    giveEgg(sp);
    E.SFX.win(); E.toast(tx('b.day.gotEgg'), 'gold');
    daycareSheet();
  }
  // 大地图每走一步调一次：带头的怪兽慢慢变亲、蛋慢慢孵、怪兽幼儿园慢慢出蛋。返回要孵出来的蛋
  function stepHook() {
    const m = M();
    m.walk = (m.walk || 0) + 1;
    if (m.walk % 60 === 0) befriend(lead(), 1);
    const d = m.day;
    if (d && d.mons.length) {
      d.steps++;
      if (d.mons.length === 2 && !d.egg && d.steps % 180 === 0 && canBreed(d.mons[0], d.mons[1])) {
        d.egg = true; d.eggSp = eggFamily(d);
        E.save();   // 位置记录只带步数，产蛋这一步要把蛋一起存好
      }
    }
    const egg = m.team.map(byUid).find(x => x && x.egg && --x.steps <= 0);
    return egg ? { hatch: egg.uid, sp: egg.sp } : null;
  }
  // 孵出来：变成 5 级的小怪兽（有机会是稀有色），然后起名字
  function hatch(u) {
    const egg = byUid(u); if (!egg || !egg.egg) return null;
    delete egg.egg; delete egg.steps;
    egg.lv = 5; egg.xp = 0; egg.fr = 120; egg.moves = defaultMoves(egg.sp, 5); egg.hp = null;
    if (Math.random() < 1 / 32) { egg.shiny = true; (M().shinyDex = M().shinyDex || {})[egg.sp] = 1; }
    M().dex[egg.sp] = 'caught';
    E.save();
    return egg;
  }

  // ---------- 怪兽手册：出没地点 ----------
  let HAB_INDEX = null;
  function habitatIndex() {
    if (HAB_INDEX) return HAB_INDEX;
    HAB_INDEX = {};
    const EM = window.EchoMaps; if (!EM) return HAB_INDEX;
    EM.all().forEach(id => {
      const mp = EM.get(id); if (!mp || mp.kind === 'inside' || mp.kind === 'town' || (mp.def && mp.def.calm)) return;
      const flat = mp.grid.map(r => r.join('')).join(''), habs = [];
      // how 存字表的键（显示时按界面语言取）；地图名按界面语言取（中文名 / 英文名）
      if (flat.includes(',')) habs.push([mp.kind === 'under' ? 'water' : mp.hab || (mp.kind === 'cave' ? 'cave' : 'grass'), mp.kind === 'under' ? 'b.hab.weed' : mp.kind === 'cave' ? 'b.hab.cave' : 'b.hab.grass']);
      if (flat.includes(':')) habs.push(['cave', 'b.hab.cave']);
      if (/[~D]/.test(flat) && mp.kind !== 'under') habs.push(['water', 'b.hab.water']);
      habs.forEach(([h, hk]) => wildTable(mp.z, h).forEach(sp => { const L = HAB_INDEX[sp.id] = HAB_INDEX[sp.id] || []; const nmp = mp.name || mp.id; if (!L.some(x => x.zh === nmp && x.hk === hk)) L.push({ zh: nmp, en: mp.en || nmp, hk }); }));
    });
    return HAB_INDEX;
  }
  // 出没地点（按界面语言）：[{ name 地图名, how 怎么遇到 }]
  const habitatsOf = id => (habitatIndex()[id] || []).map(x => ({ name: label(x), how: tx(x.hk) }));
  // 老名单里没有、住在自己家里的（homes.js 的 21 家）
  const homesOf = id => (window.EchoHomes && window.EchoMaps ? EchoHomes.where(id) : []).map(w => { const mp = EchoMaps.get(w.map) || {}; return { name: label({ zh: mp.name || w.map, en: mp.en || w.map }), how: tx(w.how || (mp.kind === 'under' ? 'b.hab.weed' : 'b.hab.' + w.hab)) }; });
  function habitatHTML(id) {
    const s = SPECIES[id], L = habitatsOf(id).concat(homesOf(id));
    let txt;
    if (L && L.length) txt = L.slice(0, 5).map(x => hx('b.hab.one', { name: x.name, how: x.how })).join(hx('b.sep.list')) + (L.length > 5 ? hx('b.hab.more', { n: L.length }) : '');
    else if (s.legend) txt = hx('b.hab.legend');
    else if (s.starter) txt = hx('b.hab.starter', { isle: isleName(0) });
    else if (s.from && SPECIES[s.from]) { const b = habitatsOf(baseOf(id)).concat(homesOf(baseOf(id))); txt = b.length ? hx('b.hab.fromAt', { from: spN(SPECIES[s.from]), base: spN(SPECIES[baseOf(id)]), place: b[0].name }) : hx('b.hab.from', { from: spN(SPECIES[s.from]) }); }
    else if (window.EchoSight && !E.lang && EchoSight.may(id)) txt = hx('b.hab.sight');
    else txt = hx('b.hab.none');
    return '<p class="dex-hab">' + hx('b.hab.t') + txt + '</p>';
  }

  // ---------- 我的怪兽 / 怪兽手册 / 回声球 ----------
  // 一只怪兽的信息行，btn 是右边的按钮
  function monRow(mon, btn, inTeam) {
    const s = SPECIES[mon.sp];
    if (mon.egg) return '<div class="mrow"><span class="mrow-svg">' + EGG_SVG + '</span><div class="mrow-i"><b>' + hx('b.egg', { w: T_('ui', 'Egg') }) + '</b> <small>' + hx(eggHint(mon)) + '</small>' + (inTeam ? '<div class="chips"><span class="lvchip in">' + hx('b.inTeam') + '</span></div>' : '') + '</div><div class="mrow-b">' + btn + '</div></div>';
    return '<div class="mrow"><span class="mrow-svg">' + svgMon(mon) + '</span><div class="mrow-i"><b>' + (mon.shiny ? '✨' : '') + nm(mon) + '</b> <small>' + subName(mon) + '</small> ' + heartsHTML(mon) + '<div class="chips">' + chips(mon.sp) + '<span class="lvchip">Lv ' + mon.lv + '</span>' + (inTeam ? '<span class="lvchip in">' + hx('b.inTeam') + '</span>' : '') + '</div>' +
      '<small>' + hx('b.hpOf', { hp: curHp(mon), max: stats(mon).hp }) + (curHp(mon) === 0 ? hx('b.tiredOut') : mon.st ? ' · ' + E.esc(label(STATUS[mon.st])) : '') + '</small>' +
      '<div class="xpbar"><i style="width:' + (mon.xp / xpNeed(mon.lv) * 100) + '%"></i></div></div><div class="mrow-b"><button class="btn small ghost" data-act="mSum" data-u="' + mon.uid + '">' + hx('b.more') + '</button>' + btn + '</div></div>';
  }
  const teamMons = () => M().team.map(byUid).filter(Boolean);
  const boxMons = () => M().box.filter(x => !M().team.includes(x.uid)).sort((a, b) => b.lv - a.lv);
  // 电脑箱子：10 个箱子，每个 48 只（2026-12-22 从 24 只加大；箱子个数、存档的样子都没变，老存档不用搬，退回旧版也一只不少）
  const BOXES = 10, BOX_CAP = 48;
  const boxNo = x => Math.max(0, Math.min(BOXES - 1, x.bx | 0));
  const inBox = k => M().box.filter(x => !M().team.includes(x.uid) && boxNo(x) === k);
  // 第一个有空位的；十个都有 48 只了就放进最少的那一个（一只都不会丢，也不用说什么）
  const freeBox = () => { const n = Array(BOXES).fill(0), m = M(), t = new Set(m.team); m.box.forEach(x => { if (!t.has(x.uid)) n[boxNo(x)]++; }); const k = n.findIndex(c => c < BOX_CAP); return k >= 0 ? k : n.indexOf(Math.min(...n)); };
  // 新怪兽（收服的、孵出来的、蛋）：队伍没满放队伍，满了放第一个有空位的箱子
  function addMon(mon) {
    const m = M();
    m.box.push(mon);
    if (m.team.length < TEAM_MAX) m.team.push(mon.uid); else mon.bx = freeBox();
  }
  // 说了三句就跟来的（homes.js）：和收服一样记（手册、回声球、起名字、今天的任务），只是没打
  function join(id, lv, shiny) {
    const m = M(), mon = newMon(id, lv);
    ensureMoves(mon);
    if (shiny) { mon.shiny = true; (m.shinyDex = m.shinyDex || {})[id] = 1; }
    mon.fr = 70;
    addMon(mon);
    m.dex[id] = 'caught';
    (m.pendingNick = m.pendingNick || []).push(mon.uid);
    m.caught = (m.caught || 0) + 1;
    E.qProg('catch', 1);
    return mon;
  }
  // 队伍：看状态、换主力。存进箱子 / 从箱子取出要去休息站的电脑
  function teamSheet() {
    const rows = teamMons().map((mon, k) => monRow(mon, k === 0 ? '<span class="lead-tag">' + hx('b.lead') + '</span>' : '<button class="btn small" data-act="mLead" data-u="' + mon.uid + '">' + hx('b.setLead') + '</button>', true)).join('');
    const nb = boxMons().length;
    E.openModal('<h2>' + hx('b.team.t', { n: teamMons().length, max: TEAM_MAX }) + '</h2><p>' + hx('b.team.p') + '</p>' + rows +
      (nb ? '<p class="tip">' + hx('b.team.box', { n: nb }) + '</p>' : '') +
      '<button class="btn ghost wide" data-act="close">' + hx('b.close') + '</button>');
  }
  // 休息站的电脑：队伍和箱子互相换。一只一张小图（2026-12-22：一箱 48 只，一行一只要滑很久），点一下小图，下面才出来它的名字和按钮。
  // 只画正在看的那一箱，图滚到了才读；「找一找」按属性从十个箱子里挑，那时一次先画 48 张，往下滑再接着画
  const PCV = { u: '', find: false, type: '', swap: false }, PC_STEP = 48;   // 现在点着哪一只；找一找开着没有、挑的哪一种；正在问和谁换
  const PC_SORT = { lv: '💪', new: '🆕', no: '🔢', name: '🔤' };
  const lazyPic = mon => svgMon(mon).replace('<img ', '<img loading="lazy" decoding="async" ');
  const pcTile = (mon, tag) => '<button class="pc-i' + (mon.uid === PCV.u ? ' on' : '') + '" data-act="mPick" data-u="' + mon.uid + '" aria-label="' + (mon.egg ? hx('b.egg', { w: T_('ui', 'Egg') }) : E.esc((mon.shiny ? '✨' : '') + nm(mon)) + ', Lv ' + mon.lv) + '">' + lazyPic(mon) + '<small>' + (mon.egg ? '🥚' : (mon.shiny ? '✨' : '') + 'Lv ' + mon.lv) + '</small>' + (tag || '') + '</button>';
  // 换进来以后队伍里还有没有能对战的（蛋不算）
  const canSwap = (inn, out) => !!inn && !!out && (able(inn) || anyAlive(out.uid));
  // 「找一找」里能挑的：手里有的属性（按手册的顺序），还有「不止一只」
  function pcKinds(list) {
    const n = {}, all = {};
    M().box.forEach(x => { if (!x.egg) all[x.sp] = (all[x.sp] || 0) + 1; });
    list.forEach(x => { if (!x.egg) SPECIES[x.sp].types.forEach(t => { n[t] = 1; }); });
    return { types: D.ORDER.filter(t => n[t]), two: x => !x.egg && all[x.sp] > 1 };
  }
  function pcList() {
    const m = M(), by = m.pcSort || 'lv', at = new Map(m.box.map((x, i) => [x.uid, i])), no = x => SPECIES[x.sp].dexNo || 9999;
    const sorter = { lv: (a, b) => b.lv - a.lv, no: (a, b) => no(a) - no(b), name: (a, b) => nm(a).localeCompare(nm(b)), new: (a, b) => at.get(b.uid) - at.get(a.uid) }[by] || ((a, b) => b.lv - a.lv);
    if (!PCV.find) return inBox(m.pcBox || 0).sort(sorter);
    const t = new Set(m.team), all = m.box.filter(x => !t.has(x.uid)), K = pcKinds(all);
    if (PCV.type === 'two') return all.filter(K.two).sort((a, b) => no(a) - no(b) || b.lv - a.lv);   // 一样的排在一起
    return all.filter(x => !PCV.type || (!x.egg && SPECIES[x.sp].types.includes(PCV.type))).sort(sorter);
  }
  let pcIO = null;
  function pcSheet(k) {
    const m = M();
    if ($('modal').hidden) Object.assign(PCV, { u: '', find: false, type: '' });
    PCV.swap = false;
    if (k != null) { m.pcBox = Math.max(0, Math.min(BOXES - 1, k)); PCV.find = false; }
    const cur = m.pcBox || 0, by = m.pcSort || 'lv', list = pcList(), tag = x => PCV.find ? '<i class="pc-no">' + (boxNo(x) + 1) + '</i>' : '';
    if (PCV.u && !byUid(PCV.u)) PCV.u = '';
    let head;
    if (PCV.find) {
      const K = pcKinds(m.box.filter(x => !m.team.includes(x.uid)));
      head = '<div class="pc-kind">' + K.types.map(t => '<button class="pc-k' + (PCV.type === t ? ' on' : '') + '" data-act="mPcType" data-k="' + t + '" aria-pressed="' + (PCV.type === t) + '" style="--tc:' + TYPES[t].color + '"><i>' + TICON[t] + '</i><small>' + E.esc(label(TYPES[t])) + '</small></button>').join('') +
        (m.box.some(x => K.two(x) && !m.team.includes(x.uid)) ? '<button class="pc-k' + (PCV.type === 'two' ? ' on' : '') + '" data-act="mPcType" data-k="two" aria-pressed="' + (PCV.type === 'two') + '"><i>👯</i><small>' + hx('b.pc.two') + '</small></button>' : '') + '</div>';
    } else head = '<h3 class="pc-h">' + hx('b.pc.box', { w: T_('ui', 'Box'), n: cur + 1 }) + '</h3><div class="pc-tabs">' + Array.from({ length: BOXES }, (_, i) => '<button class="btn small ' + (i === cur ? 'sun' : 'ghost') + '" data-act="mBox" data-b="' + i + '">' + (i + 1) + '<small>' + inBox(i).length + '</small></button>').join('') + '</div>';
    const sorts = '<div class="pc-sort" role="group" aria-label="' + hx('b.pc.sort') + '"><button class="pc-s find' + (PCV.find ? ' on' : '') + '" data-act="mPcFind" data-on="' + (PCV.find ? 0 : 1) + '">' + (PCV.find ? '<i>📦</i>' + hx('b.pc.back') : '<i>🔍</i>' + hx('b.pc.find')) + '</button>' +
      Object.keys(PC_SORT).map(s => '<button class="pc-s' + (s === by ? ' on' : '') + '" data-act="mPcSort" data-k="' + s + '" aria-pressed="' + (s === by) + '"' + (PCV.type === 'two' ? ' disabled' : '') + '><i>' + PC_SORT[s] + '</i>' + hx('b.pc.' + s) + '</button>').join('') + '</div>';
    if (pcIO) { pcIO.disconnect(); pcIO = null; }
    E.openModal('<div class="pc"><div class="pc-top"><h2>' + hx('b.pc.t') + '</h2><h3 class="pc-h">' + hx('b.pc.team', { n: m.team.length, max: TEAM_MAX }) + '</h3><div class="pc-grid pc-team">' + teamMons().map((mon, i) => pcTile(mon, i ? '' : '<i class="pc-no">⭐</i>')).join('') + '</div></div>' +
      '<div class="pc-box">' + head + sorts + '<div class="pc-grid" id="pc-grid">' + list.slice(0, PC_STEP).map(x => pcTile(x, tag(x))).join('') + '</div>' + (list.length ? '' : '<p class="tip">' + hx('b.pc.empty') + '</p>') + '</div>' +
      '<div class="pc-foot"><div class="pc-pick" id="pc-pick"></div><button class="btn ghost wide" data-act="close">' + hx('b.pc.close') + '</button></div></div>');
    pcPick(PCV.u, true);
    // 超过 48 张的（老存档堆在一个箱子里的、找一找）：滑到最后几排再接着画
    let i = PC_STEP;
    if (list.length > i) {
      const g = $('pc-grid'), more = () => { g.insertAdjacentHTML('beforeend', list.slice(i, i += PC_STEP).map(x => pcTile(x, tag(x))).join('')); };
      if (!window.IntersectionObserver) { while (i < list.length) more(); return; }
      const io = pcIO = new IntersectionObserver(es => { if (!g.isConnected) { io.disconnect(); return; } if (!es.some(e => e.isIntersecting)) return; io.disconnect(); more(); if (i < list.length) io.observe(g.lastElementChild); }, { root: $('sheet'), rootMargin: '300px' });
      io.observe(g.lastElementChild);
    }
  }
  // 点了一只小图：下面那一条写它是谁、能做什么。再点一下收起来；整页不重画，箱子留在滑到的地方
  function pcPick(u, keep) {
    const box = $('pc-pick'), m = M(); if (!box) return;
    if (!keep) { u = PCV.u === u ? '' : u; PCV.swap = false; E.SFX.tap(); }
    const ask = keep && PCV.swap; PCV.swap = false;
    const mon = u && byUid(u); PCV.u = mon ? u : '';
    let on = null; document.querySelectorAll('#sheet .pc-i').forEach(b => { const is = b.dataset.u === PCV.u; b.classList.toggle('on', is); if (is) on = b; });
    if (on && !keep) setTimeout(() => { if (on.isConnected) on.scrollIntoView({ block: 'nearest' }); }, 0);   // 下面那一条变高了，别把点的这一只盖住
    box.classList.toggle('none', !mon);
    if (!mon) { box.innerHTML = '<p class="tip">' + hx('b.pc.tap') + '</p>'; return; }
    const s = SPECIES[mon.sp], at = m.team.indexOf(u), B_ = (act, cls, key, x) => '<button class="btn small ' + cls + '" data-act="' + act + '" data-u="' + u + '" data-pc="1"' + (x || '') + '>' + hx(key) + '</button>';
    const who = '<div class="pc-who"><span class="pc-big">' + svgMon(mon) + '</span><div>' + (mon.egg ? '<b>' + hx('b.egg', { w: T_('ui', 'Egg') }) + '</b><small>' + hx(eggHint(mon)) + '</small>'
      : '<b>' + (mon.shiny ? '✨' : '') + nm(mon) + ' <small>' + subName(mon) + '</small></b><div class="chips">' + chips(mon.sp) + '<span class="lvchip">Lv ' + mon.lv + '</span>' + heartsHTML(mon) + '</div>') + '</div></div>';
    if (ask) {
      box.innerHTML = who + '<p class="pc-ask">' + hx('b.pc.swap') + '</p><div class="pc-grid pc-team">' + teamMons().map(x => pcTile(x).replace('data-act="mPick" data-u="' + x.uid + '"', 'data-act="mSwap" data-u="' + u + '" data-w="' + x.uid + '"' + (canSwap(mon, x) ? '' : ' disabled'))).join('') + '</div><div class="pc-do">' + B_('mSwapNo', 'ghost', 'b.pc.keep') + '</div>';
      return;
    }
    box.innerHTML = who + '<div class="pc-do">' + (at > 0 ? B_('mLead', 'sun', 'b.setLead') : at === 0 ? '<span class="lead-tag">' + hx('b.lead') + '</span>' : B_('mJoin', 'sun', 'b.pc.join')) +
      (at >= 0 ? B_('mBench', 'ghost', 'b.pc.bench', !anyAlive(u) ? ' disabled' : '') : B_('mMoveAsk', 'ghost', 'b.pc.move')) + B_('mSum', 'ghost', 'b.more', ' data-back="mPc"') + '</div>';
  }
  // 队伍里已经有六只：和其中一只换位置，换出来的那只去它原来的箱子
  function pcSwap(u, w) {
    const m = M(), a = byUid(u), b = byUid(w), i = m.team.indexOf(w);
    if (i < 0 || m.team.includes(u) || !canSwap(a, b)) return;
    m.team[i] = u; b.bx = boxNo(a); PCV.u = u;
    E.save(); E.SFX.tap(); pcSheet(); E.renderHome();
  }
  function moveAsk(u) {
    const mon = byUid(u); if (!mon) return;
    E.openModal('<h2>' + hx('b.pc.moveT', { name: nm(mon) }) + '</h2><div class="pc-tabs pc-move">' + Array.from({ length: BOXES }, (_, i) => '<button class="btn ' + (boxNo(mon) === i ? 'sun' : 'ghost') + '" data-act="mMoveTo" data-u="' + u + '" data-b="' + i + '"' + (inBox(i).length >= BOX_CAP ? ' disabled' : '') + '>' + hx('b.pc.boxN', { n: i + 1 }) + '<small>' + inBox(i).length + '</small></button>').join('') + '</div><button class="btn ghost wide" data-act="mPc">' + hx('b.back') + '</button>');
  }

  // 背包：在大地图上用回复道具、悄悄喷雾、回程绳
  function bagSheet() {
    const rows = BAG_ORDER.map(id => {
      const it = ITEMS[id], n = itemCount(id);
      if (!n && id !== 'ball' && id !== 'potion') return '';
      let use = '';
      const onOff = on => hx(on ? 'b.on' : 'b.off'), useBtn = hx('b.use');
      if (id === 'expshare') use = '<button class="btn small ' + (M().expShareOn !== false ? 'sun' : 'ghost') + '" data-act="mExpShare">' + onOff(M().expShareOn !== false) + '</button>';
      else if (id === 'dowsing') use = '<button class="btn small ' + (M().dowseOn !== false ? 'sun' : 'ghost') + '" data-act="mDowse">' + onOff(M().dowseOn !== false) + '</button>';
      else if (id === 'bike') use = '<button class="btn small" data-act="mUse" data-id="bike"' + (FH && FH.inWorld() ? '' : ' disabled') + '>' + hx('b.ride') + '</button>';
      else if (it.ride) { use = window.EchoRideLearn ? EchoRideLearn.bagBtn() : false; if (use === false) return ''; }
      else if (it.key) use = '';
      else if (STATUS_HEAL[id]) use = '<button class="btn small" data-act="mUse" data-id="' + id + '"' + (n ? '' : ' disabled') + '>' + useBtn + '</button>';
      else if (it.stone) use = '<button class="btn small" data-act="mUse" data-id="' + id + '"' + (n ? '' : ' disabled') + '>' + useBtn + '</button>';
      else if (it.heal || id === 'revive') use = '<button class="btn small" data-act="mUse" data-id="' + id + '"' + (n ? '' : ' disabled') + '>' + useBtn + '</button>';
      else if (id === 'repel') use = '<button class="btn small" data-act="mUse" data-id="repel"' + (n && FH && FH.inWorld() ? '' : ' disabled') + '>' + useBtn + '</button>';
      else if (id === 'rope') use = '<button class="btn small" data-act="mUse" data-id="rope"' + (n && FH && FH.canRope() ? '' : ' disabled') + '>' + useBtn + '</button>';
      // 名字按界面语言；小字里的英文名只在名字不是英文时才写（中文界面：说明 · Echo Ball）
      const name = label(it);
      return '<div class="ach"><span class="ae">' + it.icon + '</span><div style="flex:1"><b>' + E.esc(name) + ' ×' + n + '</b><small>' + E.esc(it.desc) + (!it.ride && name !== T_('item', it.en) ? ' · ' + TH_('item', it.en) : '') + '</small></div>' + use + '</div>';
    }).join('');
    E.openModal('<h2>' + hx('b.bag.t') + '</h2><p>' + hx('b.bag.p', { n: E.S.coins }) + '</p>' + rows + '<button class="btn ghost wide" data-act="close">' + hx('b.close') + '</button>');
  }
  // 选一只怪兽用回复道具
  function useItem(id) {
    const it = ITEMS[id];
    if (itemCount(id) <= 0) return;
    if (id === 'repel') { addItem(id, -1); E.save(); E.closeModal(); FH && FH.repel(); return; }
    if (id === 'rope') { addItem(id, -1); E.save(); FH && FH.rope(); return; }
    if (id === 'bike') { FH && FH.bike(); return; }
    const rows = teamMons().map(mon => {
      const max = stats(mon).hp, hp = curHp(mon), ok = STATUS_HEAL[id] ? STATUS_HEAL[id].includes(mon.st) : it.stone ? !!itemEvo(mon, id) : id === 'revive' ? hp === 0 : hp > 0 && hp < max;
      return monRow(mon, '<button class="btn small sun" data-act="mUseOn" data-id="' + id + '" data-u="' + mon.uid + '"' + (ok ? '' : ' disabled') + '>' + it.icon + ' ' + hx('b.use') + '</button>', true);
    }).join('');
    E.openModal('<h2>' + hx('b.useOn.t', { icon: it.icon, item: label(it) }) + '</h2><p>' + E.esc(it.desc) + '</p>' + rows + '<button class="btn ghost wide" data-act="mBag">' + hx('b.bag.back') + '</button>');
  }
  function useItemOn(id, u) {
    const mon = byUid(u), it = ITEMS[id];
    if (!mon || itemCount(id) <= 0) return;
    const max = stats(mon).hp, hp = curHp(mon);
    if (STATUS_HEAL[id]) { if (!STATUS_HEAL[id].includes(mon.st)) return; mon.st = null; addItem(id, -1); E.save(); E.SFX.coin(); E.toast(tx('b.item.st', { icon: it.icon, name: nm(mon) }), 'gold'); if (itemCount(id) > 0) useItem(id); else bagSheet(); return; }
    if (it.stone) { const ev = itemEvo(mon, id); if (!ev) return; const go = () => { addItem(id, -1); E.closeModal(); evolveTo(mon, ev.to); }; if (!window.EchoRideLearn || !EchoRideLearn.evoAsk(mon, ev.to, go, () => bagSheet())) go(); return; }
    if (id === 'revive') { if (hp > 0) return; mon.hp = Math.round(max / 2); }
    else { if (hp === 0 || hp >= max) return; mon.hp = Math.min(max, hp + Math.max(20, Math.round(max * it.heal))); }
    addItem(id, -1);
    E.save(); E.SFX.coin();
    E.toast(tx('b.item.hp', { icon: it.icon, name: nm(mon) }), 'gold');
    E.say(nm(mon) + ' feels better!');
    if (itemCount(id) > 0) useItem(id); else bagSheet();
  }
  // 怪兽手册：每页 24 只，点开看详情（英文介绍 + 中文 + 进化路线）；家庭版的番外排在最后，不编号
  const DEX_PAGE = 24;
  let dexPage = 0;
  function dexSheet(pg) {
    const m = M(), pages = Math.ceil(ORDER.length / DEX_PAGE);
    if (pg != null) dexPage = Math.max(0, Math.min(pages - 1, pg));
    const ids = ORDER.slice(dexPage * DEX_PAGE, dexPage * DEX_PAGE + DEX_PAGE);
    const nav = '<div class="dex-nav"><button class="btn small ghost" data-act="mDexPage" data-p="' + (dexPage - 1) + '"' + (dexPage ? '' : ' disabled') + '>◀</button><span>' + hx('b.dex.page', { p: dexPage + 1, n: pages }) + '</span><button class="btn small ghost" data-act="mDexPage" data-p="' + (dexPage + 1) + '"' + (dexPage < pages - 1 ? '' : ' disabled') + '>▶</button></div>';
    E.openModal('<h2>' + hx('b.dex.t', { a: caughtN(), b: D.total }) + '</h2><p>' + hx('b.dex.p') + '</p>' + nav + '<div class="dex">' + ids.map(id => {
      const s = SPECIES[id], st = m.dex[id];
      // 收服了：小字是中文名（中文界面）；英语界面没有中文名，写「Caught」
      return '<button class="dex-i ' + (st || 'none') + '" data-act="mDexOne" data-sp="' + id + '"' + (st ? '' : ' disabled') + '><span class="dex-no">' + (s.dexNo ? String(s.dexNo).padStart(3, '0') : hx('b.dex.extra')) + ((m.shinyDex || {})[id] ? ' ✨' : '') + '</span><span class="dex-svg">' + (st ? svg(id) : '') + '</span><b>' + (st ? spH(s) : '???') + '</b><small>' + (st === 'caught' ? E.esc(zhL(s) || tx('b.dex.caught')) : hx(st ? 'b.dex.seen' : 'b.dex.none')) + '</small></button>';
    }).join('') + '</div>' + nav + '<button class="btn ghost wide" data-act="close">' + hx('b.close') + '</button>');
  }
  function dexOne(id) {
    const s = SPECIES[id], st = M().dex[id], esc = E.esc;
    if (!st) return;
    const chain = [];
    let root = s; while (root.from) root = SPECIES[root.from];
    const walk = (x, depth) => { chain.push({ x, depth }); (x.evo || []).forEach(e => walk(SPECIES[e.to], depth + 1)); };
    walk(root, 0);
    const how = x => { const f = x.from && (SPECIES[x.from].evo || []).find(e => e.to === x.id); return f ? (f.lv ? 'Lv ' + f.lv : D.STONES[f.item] ? E.esc(label(D.STONES[f.item])) : '') : ''; };
    // 标题：编号 + 英文名 +（中文名）；没收服时中文名写「？」；英语界面没有中文名，括号整个不要
    const zg = zhL(s), zp = zg ? zhOf({ zh: st === 'caught' ? zg : tx('b.q') }) : '', dz = gloss({ zh: s.dexZh, en: s.dexEn });
    E.openModal('<div class="dex-big">' + svg(id) + '</div><h2>' + (s.dexNo ? 'No.' + s.dexNo : hx('b.dex.extra')) + ' ' + spH(s) + E.esc(zp) + '</h2><div class="chips" style="justify-content:center">' + chips(id) + (s.legend ? '<span class="lvchip">' + hx('b.legend') + '</span>' : '') + '</div>' +
      (st === 'caught' ? dexText(s, ' <button class="spk mini" data-act="mSayDex" data-sp="' + id + '" aria-label="' + hx('b.hear') + '">' + E.SPK + '</button>') +
        (s.words && s.words.length && !E.lang ? '<p class="tip">' + hx('b.dex.words') + s.words.map(w => '<b>' + esc(w) + '</b>').join(' + ') + '</p>' : '') : '<p class="tip">' + hx('b.dex.lock') + '</p>') +
      habitatHTML(id) + (window.EchoRideLearn ? EchoRideLearn.dexHTML(id) : '') +
      (chain.length > 1 ? '<div class="dex-chain">' + chain.map(c => { const k = M().dex[c.x.id]; return '<span class="dc' + (c.x.id === id ? ' on' : '') + '">' + (c.depth ? '<i>' + how(c.x) + ' →</i>' : '') + '<span class="dc-svg">' + (k ? svg(c.x.id) : '') + '</span><small>' + (k ? spH(c.x) : '???') + '</small></span>'; }).join('') + '</div>' : '') +
      '<div class="row"><button class="btn ghost" data-act="mDex">' + hx('b.dex.back') + '</button><button class="btn ghost" data-act="close">' + hx('b.close') + '</button></div>');
    if (st === 'caught') E.say(s.en);
  }
  function ballSheet() {
    E.openModal('<div class="big">🔮</div><h2>' + hx('b.balls.t', { n: M().balls }) + '</h2><p>' + hx('b.balls.p') + '</p>' +
      '<div class="row"><button class="btn ghost" data-act="close">' + hx('b.close') + '</button><button class="btn sun" data-act="mBuyBalls"' + (E.S.coins < 30 ? ' disabled' : '') + '>' + hx('b.balls.buy') + '</button></div>');
  }

  // ---------- 对外 ----------
  const num = (t, k) => +t.dataset[k];
  const actions = {
    mStarter: t => starterSheet(t.dataset.sp),
    mStarterMic: t => starterMic(t.dataset.sp),
    mStarterGo: t => takeStarter(t.dataset.sp),
    mStarterSkip: t => starterSkip(t.dataset.sp),
    mSayName: t => E.say(SPECIES[t.dataset.sp].en),
    mWild: t => startBattle('wild', num(t, 'z')),
    mLeader: t => startBattle('leader', num(t, 'z')),
    mTeam: teamSheet,
    mDex: () => dexSheet(),
    mDexPage: t => dexSheet(+t.dataset.p),
    mDexOne: t => dexOne(t.dataset.sp),
    mSayDex: t => E.say(SPECIES[t.dataset.sp].dexEn),
    mBalls: ballSheet,
    mBuyBalls: () => { if (E.S.coins < 30) return; E.S.coins -= 30; M().balls += 3; E.save(); E.SFX.coin(); E.renderTop(); E.renderHome(); ballSheet(); },
    mLead: t => { const m = M(); m.team = [t.dataset.u, ...m.team.filter(u => u !== t.dataset.u)]; E.save(); t.dataset.pc ? pcSheet() : teamSheet(); E.renderHome(); },
    mJoin: t => { const m = M(); if (m.team.length < TEAM_MAX && !m.team.includes(t.dataset.u)) m.team.push(t.dataset.u); else if (!m.team.includes(t.dataset.u)) { PCV.swap = true; E.SFX.tap(); pcPick(t.dataset.u, true); return; } E.save(); E.SFX.tap(); pcSheet(); },
    mSwap: t => pcSwap(t.dataset.u, t.dataset.w),
    mSwapNo: t => pcPick(t.dataset.u, true),
    mPick: t => pcPick(t.dataset.u),
    mPcFind: t => { PCV.find = t.dataset.on === '1'; PCV.type = ''; PCV.u = ''; E.SFX.tap(); pcSheet(); },
    mPcType: t => { PCV.type = PCV.type === t.dataset.k ? '' : t.dataset.k; PCV.u = ''; E.SFX.tap(); pcSheet(); },
    mBench: t => { const m = M(), mon = byUid(t.dataset.u); if (mon && anyAlive(mon.uid)) { m.team = m.team.filter(u => u !== t.dataset.u); mon.bx = inBox(m.pcBox || 0).length < BOX_CAP ? (m.pcBox || 0) : freeBox(); } E.save(); E.SFX.tap(); pcSheet(); E.renderHome(); },
    mBag: bagSheet,
    mUse: t => useItem(t.dataset.id),
    mUseOn: t => useItemOn(t.dataset.id, t.dataset.u),
    bBag: battleBag,
    bUse: t => usePotion(t.dataset.id),
    mEvoNow: t => { const m = byUid(t.dataset.u), e = m && evoReady(m); if (!e) return; delete m.noEvo; E.closeModal(); evolveTo(m, e.to); },
    mEvoOk: () => { E.closeModal(); E.renderHome(); E.sceneMusic(); afterBattleQueue(); },
    mSum: t => summarySheet(t.dataset.u, t.dataset.back),
    mSkin: t => skinTap(t.dataset.u, t.dataset.k, t.dataset.back),
    mSkinBuy: t => { const mon = byUid(t.dataset.u); if (mon && buySkin(mon, t.dataset.k)) summarySheet(t.dataset.u, t.dataset.back); else summarySheet(t.dataset.u, t.dataset.back); E.renderHome && E.renderHome(); },
    mSkinOk: () => skinClose(false),
    mSkinWear: () => skinClose(true),
    mPc: () => pcSheet(),
    mBox: t => { PCV.u = ''; pcSheet(+t.dataset.b); },
    mPcSort: t => { M().pcSort = t.dataset.k; E.save(); E.SFX.tap(); pcSheet(); },
    mMoveAsk: t => moveAsk(t.dataset.u),
    mMoveTo: t => { const mon = byUid(t.dataset.u); if (mon && inBox(+t.dataset.b).length < BOX_CAP) { mon.bx = +t.dataset.b; E.save(); E.SFX.tap(); } pcSheet(); },
    mNick: t => nickSheet(t.dataset.u, 'sum'),
    mNickPick: t => nickSay(t.dataset.n),
    mNickOwn: () => { const v = (($('nick-in') || {}).value || '').trim(); if (!/^[A-Za-z][A-Za-z]{0,9}$/.test(v)) { const tip = $('nick-tip'); if (tip) tip.textContent = tx('b.nick.bad'); return; } nickSay(v[0].toUpperCase() + v.slice(1).toLowerCase()); },
    mNickGo: () => nickDone(true),
    mNickMic: () => nickMic(),
    mNickHear: () => nickCtx && E.say(nickCtx.line, .8),
    mNickBack: () => nickCtx && nickSheet(nickCtx.u, nickCtx.then),
    mNickSkip: () => nickDone(false),
    mNickClear: () => { if (nickCtx) { nickCtx.name = SPECIES[byUid(nickCtx.u).sp].en; nickDone(true); } },
    mTalk: t => talkSheet(t.dataset.u, 'sum'),
    mTalkGo: () => talkDone(),
    mTalkMic: () => talkMic(),
    mTalkHear: () => talkCtx && talkCtx.line && E.say(talkCtx.line, .8),
    mTalkBack: t => { const c = talkCtx; talkCtx = null; if (c && c.then === 'sum') summarySheet(t.dataset.u); else E.closeModal(); },
    mDayLeave: t => dayLeave(t.dataset.u),
    mDayTake: t => dayTake(+t.dataset.i),
    mDayEgg: () => dayEgg(),
    mForget: t => forget(+t.dataset.k),
    mLearnGo: t => learnDone(+t.dataset.k),
    mLearnMic: t => learnMic(+t.dataset.k),
    mHearLearn: () => { const it = (M().pendingLearn || [])[0], ln = learnL('learn a move', null, it ? SPECIES[byUid(it.u).sp].en + ', learn ' + mvName(parseMove(it.id))[0] + '!' : ''); if (ln) E.say(ln.t, .8); else if (it) E.say(nm(byUid(it.u)) + ', learn ' + mvName(parseMove(it.id))[0] + '!', .8); },
    mExpShare: () => { M().expShareOn = M().expShareOn === false; E.save(); bagSheet(); },
    mDowse: () => { M().dowseOn = M().dowseOn === false; E.save(); bagSheet(); },
    bSwitch: switchSheet,
    bSwitchTo: t => doSwitch(+t.dataset.k),
    bMove: t => onMove(num(t, 'i')),
    bCatch: t => onCatch(t && t.dataset && t.dataset.ball),
    bMic: onMic,
    bOpt: t => onOpt(num(t, 'i')),
    bLOpt: t => listenPick(num(t, 'i')),
    bRate: t => onRate(num(t, 'v')),
    bHint: () => { if (!B || B.turn !== 'task') return; B.hinted = true; const s = $('b-say'); if (s) { s.classList.remove('mask'); s.innerHTML = E.wordsHTML(B.task.target); } const bl = document.querySelector('#b-panel [data-act=bBlind]'); if (bl) bl.remove(); const hb = document.querySelector('#b-panel [data-act=bHint]'); if (hb) hb.outerHTML = capBtn('hear', 'bHear', E.SPK, hx('b.hearModel'), hx('b.hearModel')); E.say(B.task.target); },
    // 🔥 不看字念：把咒语藏起来，念对伤害 ×1.5、可以暴击
    bBlind: () => { if (!B || B.turn !== 'task' || !B.task || B.task.kind !== 'sent' || !canBlind() || B.hinted) return; B.blind = true; taskPanel(); },
    // 大招：自己先看选项（这次就不能暴击了）
    bShowOpts: () => { if (!B || B.turn !== 'task' || !B.task || B.task.kind !== 'ult') return; B.hinted = true; showOpts(true); },
    bHear: () => B && B.task && askSay(B.task.target, 0.8),
    bHearQ: () => B && B.task && askSay(B.task.prompt, undefined, 'm'),
    bBack: () => { if (B && B.turn === 'task') { E.stopListening(); if (B.turns) { B.moves--; B.pickMv = true; } menu(); } },   // 开场练三下：按了「换个技能」就真的出挑招式那一屏
    bDef: t => defend(num(t, 'i')),
    bDefHear: () => { const d = B && B.def; if (d) hearOr(d.spell, 0.8, 'm', () => defShow(d)); },
    bPotion: () => usePotion('potion'),
    bEnd: () => { if (!B) return; const cb = B.onEnd, res = B.result || 'flee'; E.closeModal(); writeBack(); stopBattle(); if (cb) cb(res); setTimeout(afterBattleQueue, 500); },
    bFlee: () => {
      if (!B || B.turn === 'done') { B && B.onEnd ? actions.bEnd() : actions.bHome(); return; }
      E.openModal('<h2>' + (B.leg ? B.leg.txt('flee') : hx(B.kind === 'wild' ? 'b.flee.wild' : 'b.flee.t')) + '</h2><p>' + (B.leg ? B.leg.txt('flee.p') : hx('b.flee.p')) + '</p><div class="row"><button class="btn ghost" data-act="' + (B.onEnd ? 'bEnd' : 'bHome') + '">' + hx('b.flee.go') + '</button><button class="btn" data-act="close" data-focus>' + hx('b.flee.stay') + '</button></div>');
    },
    bHome: () => { E.closeModal(); writeBack(); stopBattle(); E.goHome('mon'); },
  };

  window.MonsterGame = {
    init(api) { E = api; window.MonTalk?.init(api); return actions; },
    fresh: () => ({ box: [], team: [], dex: {}, badges: {}, balls: 5, potions: 2, bag: {}, wins: 0, caught: 0, evolved: 0 }),
    // 老存档：队伍从 3 只扩到 6 只，把箱子里等级最高的先补进队伍
    migrate() {
      const m = M();
      (m.box || []).forEach(ensureMoves);
      for (const x of m.box.concat(m.day?.mons || [])) if (x.lv >= 100) x.xp = xpNeed(100);
      const d = m.day;
      if (d && ((d.egg && !d.eggSp) || d.mons.some(x => x.dayStart == null))) {
        if (d.egg && !d.eggSp) d.eggSp = eggFamily(d);
        d.mons.forEach(x => { if (x.dayStart == null) x.dayStart = 0; });   // 旧版本是从头数的步子，更新后不能把已经长的等级弄没
        E.save();
      }
      m.skins = m.skins || {}; m.skinDry = m.skinDry | 0;   // 幻彩：每一家有的、连着没掉的场数
      // 箱子里稀有色怪兽的 2D 图标先转好色（菜单、手册、队伍打开时就是稀有色）
      if (window.Mon3D && Mon3D.prepIcons) Mon3D.prepIcons((m.box || []).filter(x => (x.shiny || (x.skin && SKINS[x.skin])) && !x.egg && SPECIES[x.sp]).map(spOf));   // 稀有色、穿着幻彩的：图标要先转色，提前做好
      if (m.v === 2) return;
      m.v = 2;
      m.bag = m.bag || {};
      boxMons().slice(0, Math.max(0, TEAM_MAX - m.team.length)).forEach(x => m.team.push(x.uid));
      E.save();
    },
    setFieldHooks: h => { FH = h; },
    STARTERS, STRONG, grown,
    // 按属性配一队怪兽（反派、擂主、冠军用）：同一个 seed 每次都一样，等级够了就是进化形态
    teamOf(types, n, lv, seed) {
      let pool = D.list.filter(s => !s.legend && !s.starter && isBase(s) && s.r <= 2 && s.types.some(t => types.includes(t)));
      if (!pool.length) pool = REGION1.filter(isBase);
      pool = pool.slice().sort((a, b) => hash(seed, a.id) - hash(seed, b.id));
      return Array.from({ length: n }, (_, k) => { const l = lv + k; return newMon(grown(pool[k % pool.length].id, l + 2), l); });
    },
    species: id => SPECIES[id],
    newMon,
    // 开场剧情里从博士的包里选的伙伴
    giveStarter(id) {
      const m = M();
      if (m.box.length) return null;
      const mon = newMon(id, 5);
      m.box.push(mon); m.team = [mon.uid]; m.dex[id] = 'caught';
      E.save();
      return mon;
    },
    ITEMS, itemCount, addItem, evoReady, pcSheet, bagSheet, learnset, parseMove, stats,
    homeHTML, homeParts,
    stop: () => { writeBack(); stopBattle(); },
    battle: startBattle,
    rehost,   // 大地图的 3D 画面重建以后接着打（world.js 叫，见 tools/battle/BATTLE.md §3.4）
    _queue: () => afterBattleQueue(),   // 测试用：打完以后排着的（起名、新招、长大）
    _b: () => B,   // 测试用：当前战斗
    _strike: part => strike('b-foe', 'b-me', 'normal', Math.ceil(stats(me()).hp * part), [], 0),   // 测试用：对手打一下，掉这么几成（只演，不扣血）
    _b3: () => B3,   // 测试用：3D 战斗画面（画面丢了能不能重建，tests/apk.test.js）
    trainerFoes,
    healAll,
    anyAlive,
    leadSpecies: () => { const L = lead(); return L ? spOf(L) : null; },
    preloadTeam, warmBattle, _warmText: (k, f) => (k === 'n' ? WARMSTEPS.length : k === 'spec' ? WARMSTEPS.slice(1).reduce((a, g) => Object.assign(a, g(f)), {}) : TEXTLOG.slice()),
    lead: () => lead(),
    nm, spOf, hearts, befriend, talkSheet, nickSheet, daycareSheet, stepHook, hatch, giveEgg, makeEgg,
    monXp: (mon, xp) => gainMonXp(mon, xp),   // 大地图上给怪兽经验（finds.js 喂伙伴）：升级、学新招、进化排队都照对战里的规矩
    habitats: id => habitatsOf(id),
    _pickSkin: pickSkin,   // 测试用：抽一套这一家还没有的幻彩
    SKINS, skinsOf, famOf, areaDex, claimArea, wearSkin, buySkin,
    RW, SHINY_RATE, areaState, svg, spN, join,   // 给 homes.js：数着来的遇怪、说三句就跟来
    wildTable,   // 一个区域某种栖息地平时会出的怪兽（今日目击用它来挑「平时在这里遇不到的」）
    zoneLv,
    afterHome: () => setTimeout(afterBattleQueue, 400),
    caughtCount: s => ORDER.filter(id => COUNTED.has(id) && s.mon.dex[id] === 'caught').length,
    total: D.total,
  };
})();
