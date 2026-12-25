// 哪些字进第一批（公开版的人头 8 天会看到的）、哪些留到以后，每一条写明为什么。extract.js 用
'use strict';
// 整个文件都进第一批的（对战、大地图、剧情、找东西、今日目击、指路、第 0 和 1 座岛）
const ALL = ['monsters.js', 'world.js', 'story.js', 'finds.js', 'homes.js', 'ride.js', 'ride-learn.js', 'wardrobe.js', 'sighting.js', 'guide.js', 'guide-ui.js', 'isles/a-hello-crayon.js', 'account.js', 'setup.js', 'packs.js', 'talk.js', 'talk-core.js'];
// 上面这些文件里不进第一批的：[键的开头, 为什么]
const SKIP = [
  // 家庭版、上门安装的销售版才有（自己填阿里云密钥）
  ['tk.cfg.', '家庭版：填阿里云密钥、服务地址'], ['tk.warn', '家庭版：还没连上服务'], ['tk.foot.cfg', '家庭版'], ['tk.err.code', '家庭版：家庭口令'], ['tk.pv.w', '家庭版的家长说明'],
  ['su.key.', '家庭版：填阿里云密钥'], ['su.doc.guide', '家庭版：开通阿里云'], ['su.dev.pay', '上门安装才有'],
  ['su.open.', '老的首次设置：公开版换成三张卡片'], ['su.kid.', '老的首次设置：公开版换成三张卡片'], ['su.who.', '老的首次设置'], ['su.done.', '老的首次设置'], ['su.tabs', '老的首次设置'], ['su.edit.head', '老的首次设置'], ['su.ui', '老的首次设置'],
  ['ac.su.', '老的首次设置里的账号那几页'], ['ac.pv.s2', '服务器在国内的那一版说明；海外用 .gm 那份'],
  ['ac.rp.', '周报：第三批'],
  // 后面的岛、冠军赛：头 8 天走不到
];
const KEEP = ['ac.pv.s2.gm', 'ac.su.pin.'];   // 上面划掉的里面还是要的（开头）
// game.js：只有这些进第一批（别的是闯关练习、学习锁、周报……公开版收进「以前的练习」，第二批再翻）
const GAME = [
  ['g.ok', ''], ['g.close', ''], ['g.cancel', ''], ['g.praise', '对战里也用'],
  ['g.save.', '存档'], ['g.store.', '存储满了'], ['g.tts.', '朗读'], ['g.sr.', '打分'], ['g.fail.', '听不到、打不了分'], ['g.bar.net', ''], ['g.bar.how', ''], ['g.bar.see', ''], ['g.bar.parent', ''], ['g.bar.busy', ''], ['g.bar.i.net', ''], ['g.bar.i.busy', ''], ['g.bar.i.tip', ''], ['g.bar.upd', '有新版本'],
  ['g.mic.', '话筒'], ['g.mt.', '试话筒'], ['g.set.', '设置'], ['g.pin.', '家长密码'], ['g.adv.', '冒险时间'], ['g.bak.', '存档备份'], ['g.err.', '出错记录'], ['g.boot.', '打开时的提示'], ['g.shell.', '顶栏'],
  ['g.ver.name', ''], ['g.ver.app', ''], ['g.ver.web.name', ''], ['g.ver.back', '设置里几页的「返回」'], ['g.hp.', '求助的话'],
  ['g.home.tab.', ''], ['g.home.start', ''], ['g.toast.ach', '对战完就会弹出来的成就'],
  ['g.ev.why.', '要家长密码的理由'], ['g.ev.pin.', ''], ['g.ev.micfix', ''], ['g.ev.bak.', ''], ['g.ev.err.', ''], ['g.ev.playfail', ''], ['g.ev.nosr', ''], ['g.ev.reset.', ''], ['g.ev.sep', ''],
  ['g.wk.', '家长页「这一周」（2026-12-21）'],
];
const GAME_SKIP = [
  ['g.fail.nokey', '家庭版'], ['g.fail.key.', '家庭版：阿里云密钥'], ['g.fail.short.', '家庭版：阿里云密钥'], ['g.mic.nokey', '家庭版'], ['g.mic.ok.key', '家庭版'], ['g.mic.key.', '家庭版'],
  ['g.set.nokey', '家庭版'], ['g.set.ai', '家庭版'], ['g.set.push', '家庭版：日报发微信'], ['g.set.pin.nat', '家庭版'], ['g.set.env.wx', '在微信里打开才有'], ['g.set.env.sr.nokey', '家庭版：阿里云密钥'], ['g.set.env.see', '家庭版：阿里云密钥'], ['g.set.env.paste', '家庭版：阿里云密钥'],
  ['g.pin.none', '家庭版'], ['g.bak.d2', '家庭版；公开版用 .pub 那份'], ['g.err.d', '家庭版；公开版用 .pub 那份'],
  ['g.ev.why.push', '家庭版'], ['g.ev.why.ver', '家庭版'],
  ['g.set.priv.ok', '家庭版；公开版用 .pub 那份'], ['g.store.p2', '家庭版；公开版用 .pub 那份'],
];
const GAME_KEEP = ['g.bak.d2.pub', 'g.err.d.pub', 'g.set.priv.ok.pub', 'g.store.p2.pub'];
// placement.js / levels.js：能力检测在公开版换成「找起点」；设置里那几行、对战里的听题还用
const PLACE = ['place.done', 'place.next', 'place.back', 'place.later', 'place.close', 'place.start', 'place.set.', 'place.learner.', 'place.lang.ui', 'place.b.listen.', 'place.sheet.', 'place.res.note', 'place.track.', 'place.hist.adj', 'lv.n', 'lv.tag', 'lv.lang.'];

const hit = (k, list) => list.find(x => { const p = Array.isArray(x) ? x[0] : x; return k === p || k.startsWith(p) || (p.endsWith('.') ? false : k.startsWith(p + '.')); });
// 进第一批吗：true，或者不进的理由
function batch1(file, key) {
  const base = key.replace(/\.(c|ch)$/, '');
  if (ALL.includes(file)) { if (hit(key, KEEP)) return true; const s = hit(base, SKIP); return s ? s[1] : true; }
  if (file === 'game.js') {
    if (GAME_KEEP.includes(base)) return true;
    const s = hit(base, GAME_SKIP); if (s) return s[1];
    if (/^g\.ach\.\w+\.n$/.test(base)) return true;   // 成就的名字：对战完弹出来的那一句里有
    return hit(base, GAME) ? true : '闯关练习、学习锁、每日任务、周报这些：公开版收进「以前的练习」，第二批';
  }
  if (file === 'placement.js' || file === 'levels.js') return hit(base, PLACE) ? true : '能力检测：公开版换成「找起点」';
  return '后面的岛，第二批';
}
// 光看中文、英文会翻错的：[键（以 . 结尾的是开头）, 给翻译的人的话]
const NOTES = [
  ['w.zh.', '说的是剧情的「意思」那一行，用你这门语言写的，不是中文：照英文那份的 translation 翻'],
  ['g.th.zh', '「意思」那一行的开关，照你这门语言写，不是中文'],
  ['pk.name.', '语言的名字，会放进别的句子里（{lang}）：写成句子中间的样子（es inglés、pt inglês、ja 英語、id bahasa Inggris）'],
  ['lv.lang.', '语言的名字，单独放在卡片上：开头大写'],
  ['b.boss', '岛主的名字，先后对着 13 座岛。拉丁字母的语言人名照英文，头衔可以翻；和 glossary 一致'],
  ['b.type', '{t} 是属性的名字（n:Fire 那些）'],
  ['g.ev.reset.word', '要玩家照着打出来的一个词，短、好打；和 g.ev.reset.ask、.aria、.need 引号里的那个词一模一样'],
  ['g.ev.reset.ask', '引号里的词 = g.ev.reset.word'], ['g.ev.reset.need', '引号里的词 = g.ev.reset.word'], ['g.ev.reset.aria', '那个词 = g.ev.reset.word'],
  ['w.sep', '一样一样列出来时中间的符号'], ['su.sep', '一样一样列出来时中间的符号'], ['g.set.sep', '一样一样列出来时中间的符号'], ['g.ev.sep', '一样一样列出来时中间的符号'], ['g.set.stop', '句号'], ['g.wk.sep', '一样一样列出来时中间的符号'], ['tk.rc.sep', '一样一样列出来时中间的符号'],
  ['b.zhName', '怪兽名字后面的小字（括号里是你这门语言的名字）'],
  ['place.learner.', '谁在学：孩子，还是青少年 / 成人自己学'],
  ['place.set.ui', '按钮「界面语言」的标题，全世界的人都要认得：照你这门语言写，后面可以留 · Language'],
];
module.exports = { batch1, ALL, NOTES };
