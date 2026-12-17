// 回声岛 · 上课画面的零件（window.TeachKite）：风筝、红线、牌子、纸条、词块、线轮（话筒）、布按钮，还有会动的四件事。
// 长什么样照 tools/teach/DESIGN.md，样式在 teach/teach.css（全在 .te 底下，漏不到老画面里）。只管画和动，不管出题、对错、声音。
//
// ==================== 接口（先写定，别的文件照它接）====================
// const K = TeachKite.mount(root, { lang, mean, reduced, romaji })
//     root 全屏的空容器（自己要有大小）。lang 要学的语言 en|es|ja|zh；mean 学的人的语言（七种之一）；reduced 减少动态效果（不给看系统）；
//     romaji：(读音, 这一块) => 罗马字，不给就用 EchoLang 日语的。会给 root 加 class「te」，放两层画线的 <canvas>，大小变了自己重排
// K.ready   Promise：字体好了（没好以前也能画，好了自己重量一次）
// 所有零件：K.什么({…}) → 一个 DOM 元素，方法直接挂在元素上；放进页面自己会画好纸。onTap 都是点一下；label 给读屏用。要学的字自动带 lang=
//
// 【版面】 K.screen({ sand, onClose, closeLabel }) → { el, bar, mid, sky, dune, x }   一屏的架子，已经放进 root：
//              bar 顶栏（x 关闭按钮、mid 中间放进度）、sky 天（放风筝和牌子，竖着排、居中）、dune 沙丘（放拇指要用的，里面就是内容那一栏）。横屏时左天右沙
//              sand：true 沙和草我来画 | false 透明（TeachStage 已经画了沙）。screen 再叫一次 = 换一屏（老的收走，线也收走）
//          K.view() → { wide 横屏, k 大小倍数（平板 1.5）, w, h, sky:{x,y,w,h}, dune:{x,y,w,h} }   页面像素，给 TeachStage 摆人用
//          层次（z-index）：0 TeachStage｜1 后面的线｜4 沙｜6 前面的线｜7 天｜8 沙丘上的东西｜9 顶栏｜12 小喇叭｜20 小字条｜30 盖上来的小页
//
// 【风筝】 K.kite(o) → el      o 可以直接是课文里的一条（t seg r），再加下面这些：
//     t 整句；seg + r 字块和读音（日语假名、中文拼音：自己分到每个汉字头上）；或者 parts: [字 | { t, r, rm 罗马字, slot 可以换的词（黄补丁）, empty 空补丁, hi 上底色, br 这块后面换行 }]
//     lang（默认 K 的 lang）  romaji: false 不要罗马字那一行  ruby: false 不标音  sub 风筝上小字写的意思
//     dye sea|leaf|fire|plum|night|sun  pat arcs|waves|rays  fill 0–1 染到哪儿（0 没碰过、1/3 听过、2/3 听懂、1 说出来）
//     hint：不给 = 全字；1 = 只露第一个字母；2 = 一个字都不露（铅笔虚线，长短和字一样）。icon:'spk' = 不写字，只画一个小喇叭
//     size 'big'（平常）| 'mid' | 'small'；w、h 最大多宽多高（不给照屏幕算）；tilt 斜几度；ribs: false 不要两边的飘带；onTap
//   el.dye(0–1, ms) 染到哪儿      el.ink(i | [i…] | 'all') 第几块的字显出来（i = seg / parts 的第几个）      el.hint(h) 换提示
//   el.set(o) 换内容（别的照旧）   el.lift() 抬一下        el.words 有几块
// K.mini({ dye, pat, on, size }) 小风筝（on 上了色没有）   K.look(i) → { dye, pat } 第几个回声长什么样（0–5 六种不重样，往后接着排）
// K.train([{ dye, pat, on }], { now, label }) 顶上那一排六只    el.on(i, true) 染满    el.now(i) 轮到第几个（那只大一点）
// K.turns(n, { label }) 对话走到第几句的小珠子                  el.at(i)
// K.string([{ dye, pat, on }], { from:[x,y], to:[x,y], size }) 天上一串小风筝（x y 是 root 的 0–1），线自己连好   el.kites、el.threads
// K.stack([风筝的 o…], { w, h }) 收尾：2–6 只大小不一的风筝错开摆、一根线串起来                              el.kites
//
// 【纸】 K.tag({ t, small 上面一行小字, hole:'top'|'left', big, pic 图的地址或元素, say 右边的小喇叭（函数）, tick, tilt, onTap }) 牛皮纸牌：他自己的语言
//            el.text(字)  el.tick(true)  el.fell(true) 躺在沙上的样子
//        K.strip({ t / seg r / parts, sub 意思, dye, say, onTap, small }) 白纸条：要学的话（示范、选项）
//        K.choices([{ t, pic, small }], { onPick(i, el) }) 一根红线上挂着几块牌子，挑一块   el.tags  el.lock(true)  el.wrong(i, 点它念什么)  el.right(i)
//        K.rod({ seg, r, mix: [先后], dye, onTile(i, 放上去了没有), onChange([…]), onFull([…]) }) 词块往杆子上挂：点一下挂上、再点一下拿回来、也能拖
//            el.order() 现在挂着的先后  el.clear() 都解下来  el.lock(true)  el.fix([对的先后]) → Promise 自己挪到对的位置
//        K.lines([{ t / seg r, sub, face 头像地址, me 是不是他自己, name }]) 「目标」那一页的几句话    el.now(i) 念到第几句
// 【按钮】 K.go({ t, sub, icon, onTap }) 布按钮   K.plain({ t, icon, onTap }) 划线的字   K.side({ t, icon, onTap }) 话筒旁边的图标加字（没有框）
//        K.chip({ t, icon, face, onTap }) 小纸片按钮（两个人的声音）   K.row([…], { even }) 排成一行   K.say(字) 线轮底下那一行，也会念给读屏听
//        K.title(字) 沙丘上的一句话   K.note(字) 小一点的
// 【线轮】 K.reel({ onTap, label, size }) → el    el.state(什么, 读屏的字)：'ready' 等你点 | 'start' 正在打开 | 'listen' 在听（中间变黄）| 'think' 在想 | 'off' 用不了 | 'tap' 现在用点的
//        K.hand({ left, reel, right, say }) 左边、线轮、右边、底下一行字，摆好   el.say(字)
//        K.level(0–1) 这一刻他的声音多大（每次量到都叫，多密都行；停了自己落下去）—— 线抖、线轮转、风筝颤都看它
//        K.level(0–1, 'they') 岛民的声音；没有音量就 K.talk(true) / K.talk(false)，自己照着说话的节奏动
// 【红线】 K.thread(a, b, { mode, bow, sag, amp, w, back, flags }) → T     T.mode(什么, ms)  T.set({…})  T.hide(true)  T.remove()
//        a、b：元素（风筝 = 底下的结，牌子 = 洞眼，线轮 = 顶上，别的 = 中间）| [元素, 't'|'b'|'l'|'r'|'c', dx, dy] | { x, y } 页面像素 | { fx, fy } root 的 0–1 | 函数 → { x, y }
//        mode：plain 绷着 | voice 他的声音往上跑 | hear 岛民的声音往下来 | slack 松了 | curl 掉在沙上打卷。back: true 画在人后面；flags: n 挂几面小旗
//        跟着会动的东西走（用 K.move 动的、四件事里动的都算）；没有东西在动时整个停下来，不占电
// 【小喇叭】 K.mouth({ at, label, onTap }) 挂在岛民嘴边（at 同红线的点）  el.talk(true) 三道声音弧  el.place(at)  el.hide(true)
// 【盖上来的】 K.toast(字, { icon, ms, act, onTap }) 一行小字条   K.sheet({ title, rows: [{ icon, t, sub, on, onTap }], go, note, onClose }) → { el, close() }（现在不方便）
//
// 【会动的四件事】 都返回 Promise（演完 / 被跳过都算完）；演的时候点一下屏幕就跳到结尾；reduced 时不飞不晃，0.2 秒淡入
//   K.fx.back({ kite, tag, train, i, from })        一个回声回来了：风筝从海上翻着飞来，线绷紧，牌子落到位，颜色往上染，train 的第 i 只也满
//   K.fx.nope({ choices, wrong, right, kite, then }) 不是这个：wrong 的线松了、躺到沙上；right 自己解开飞上去系到风筝上、打勾；then 是最后淡进来的元素
//   K.fx.yes({ choices, right, kite })              就是这个：牌子直接飞上去系好
//   K.fx.heard({ kite, reel, full })                听到了：剩下的字都显出来、颜色到 full（默认 1）、风筝抬一下
//   K.fx.open({ string, rope:[a,b], guard, next, tag, then }) 有东西打开了：风把六只吹起来、吊起绳子，守卫让开（guard 是元素或者函数），明天的风筝 next 和牌子 tag 飞来
//   K.fx.show([元素…])  一个个淡进来
// K.move(el, { x, y, r, s, o }, { ms, ease, from }) → Promise   自己要动什么都用它（线才跟得上）    K.at(el, { x, y, r, s, o }) 直接放过去
// K.skip() 正在演的跳到结尾   K.busy 在演没有   K.touch() 东西挪了地方、线要重新对一次（大小变了会自己知道，只有位置变了才要叫）
// K.freeze(t) 停在第 t 毫秒（截图、测试用）   K.destroy() 收掉
// TeachKite.icon(名字) → <svg> 字符串；TeachKite.ICONS 有哪些：mic spk slow x hush nomic noear again eye chat walk next back ok tap globe me hand gear wind play stop pen
// TeachKite.ruby(字, 读音, 语言) → [[字, 读音或空]…]  把读音分到汉字头上
(function () {
  'use strict';
  if (typeof window === 'undefined') return;
})();
