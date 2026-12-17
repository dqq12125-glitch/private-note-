// 回声岛 · 教学的上半屏（window.TeachStage）：地方、岛民、自己、自己的怪兽。图是 tools/teach/plates.js 从游戏自己的 3D 里拍的，存在 assets/teach/。
// 只管「画面」：风筝、红线、牌子、沙丘上的字和按钮都不归这里（kite.js / lesson.js），这里只告诉它们人的嘴和手在哪、天上哪一块空着。
//
// 接口（像素一律是页面像素，和 getBoundingClientRect 一样；没有说的参数都能省）：
//   const st = TeachStage.create(el, { place, light, reduced, dune, sand, flip })
//        在 el 最底下放一层 .ts（绝对定位铺满 el，z-index 0，不接点按，读屏看不见）。el 自己要有大小，position 不是 static。
//        place：下面那些地方的名字，或者一个人的名字（= 他站的地方）；light：'day'（平常）| 'eve'（傍晚：首页「今天够了」）；
//        reduced：减少动态效果（不给就看系统设置）；dune：沙丘多高；sand：false = 沙和草不要我画（只用高度来摆人）；flip：true = 人站左边、怪兽站右边
//   st.place(名字, { light, cut })           换地方（淡过去；cut 直接换）→ Promise，图好了才回来。没有这张图就退到那座岛的海滩
//   st.person(who, state, { side, size })    让一个人出现 / 换样子。side：'front' 站正对面、大、看着你（说下来、去用一下、大聊天）| 'right' | 'left' 站旁边、侧一点（见、听懂、拼）；
//                                            size：倍数，平常 1。state：idle 站着 | talk 说话 | listen 手拢在耳边听 | wait 两手放身前等 | ask 摊手问 | wave 招手 | hold 手里拿着线 | happy 高兴。
//                                            同一个人再叫一次 = 换样子，不重来。st.person(who, null) = 走开。两个人可以一左一右
//   st.monster(id, state, { side, size })    怪兽（编号 = assets/mon2d 的文件名）。state：idle 呼吸 | hop 高兴跳两下再回 idle | look 抬头看天 | wait 坐着等 | come 跑进来；id 给 null = 走开
//   st.player(look, view, { state, size })   自己：look 'boy' | 'girl'；view 'back' 背对着你（平常）| 'front'；state idle | hold 拉着线 | wave | happy；look 给 null = 走开
//   st.talk(on, level, who)                  正在说话。on：true / false；level 0–1 = 这一刻的音量（每帧叫都行），不给就自己照着说话的节奏动；who 不给 = 最后一个出现的人
//   st.mouthPoint(who) / st.handPoint(who)   → { x, y, r }：嘴（小喇叭挂这儿、声音从这儿出来）、手（线拴这儿），r = 头的半径。who 也可以是 'player'、'monster'。人不在 → null
//   st.faceBox(who)                          → { x, y, w, h }：脸的框，风筝不许盖住它
//   st.sky({ bar })                          → { x, y, w, h, side: { x, y, w, h } }：能放风筝的空地方。上面那块在所有人头顶以上、bar（顶栏，默认 56）以下；side = 人旁边、头顶以下到沙丘以上那一条
//   st.dune(height)                          沙丘现在多高（从底下量，像素）；人、怪兽、远景跟着挪。st.dune() → 现在多高。横屏时沙丘在右边，这个数不管用，看 st.box()
//   st.box()                                 → { wide, scene: {x,y,w,h}, dune: {x,y,w,h} }：wide = 横屏（左边画面、右边沙丘）
//   st.open(what, { instant })               东西打开了 → Promise（演完回来）。'road' 绳子吊起来、守卫让开 | 'shell' 贝壳打开 | 'hall' 门打开 |
//                                            'tea' 'rod' 'honey' 'books' 'stall' 'coins' 'paints' 'potion' 东西出现在人旁边。也认计划里 change.thing 的名字（starter r0 antidote …）
//   st.close(what)                           摆上还没打开的样子（'road' 拦着绳子、'shell' 合着、'hall' 门关着）
//   st.ropePoints()                          → [左, 右]：拦路绳子的两头（风筝把它吊起来时，线拴在中间）；没有绳子 → null
//   st.skip()                                正在演的动画跳到结尾        st.relayout()  el 的大小变了（自己也会看）
//   st.preload(list)                         提前下载：'gate'、'p:hugo'、'm:emberpup'、'me:girl'；Promise
//   st.destroy()
//   st.el、st.duneEl（我画的沙丘，sand: false 时是 null）
//   TeachStage.placeOf(who, z)  这个人站在哪个地方       TeachStage.has(who)  有没有拍过他      TeachStage.PLACES / PEOPLE / THINGS  名单
// 没有图的时候：地方 → 那座岛的海滩 → 一张天和海的渐变；人 → assets/people2d 的立绘（不动嘴，说话时身子轻轻点）；怪兽 → 不出现，不报错。
(function () {
  'use strict';
  window.TeachStage = { create() { throw new Error('还在做'); } };
})();
