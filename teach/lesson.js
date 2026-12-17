// 回声岛 · 上一节课：一步接一步、话筒、没听清怎么办、收尾（window.TeachLesson）。合同 tools/teach/TEACH.md §4、§5、§9；画面 DESIGN.md。
// 出什么题由 TeachPlan 定，对不对由 TeachMatch 判，对话由 TeachDialog 走，每种题长什么样在 teach/steps.js；这里只管把它们接起来。
//
// ==================== 给别的文件用的（先写定）====================
// TeachLesson.open(job, o) → L          job 是 TeachPlan 给的那种（lesson / island / again / back / fix / use 都行）
// TeachLesson.start(o) → L              o = { run 已经开好的那一次, E, el 空的全屏容器（root 也认）, onEnd, onQuit, first,
//                                            course, know, plan, mean 不给就拿 EchoTeach 的, say, rng }
//   o.onEnd(sum, go)   收尾那一页点了以后叫。sum 是 TeachPlan 的那份（另有 sum.slots：对话里他说的他自己的）；
//                      go：'use' 去告诉他（去用一下） | 'home' 回首页 | 'more' 接着上（下半节） | 'sign' 登录，让手机听懂他说的话
//   o.onQuit()         中途 ✕ / 返回键。停在哪一题已经存好了，下次 open 同一个 job 就从那一题接着来
//   o.first            第一次打开：从「目标」开始（§2）
// TeachLesson.stop()    收掉（回首页、被别的画面盖住）；不叫 onQuit
// TeachLesson.back()    返回键：自己处理了 → true（先关上面盖着的小页，再就是停在这儿、叫 onQuit）
// TeachLesson.busy      正在上
// TeachLesson.first     第一天说的第一句（只在这台手机上）：has() → Promise<bool>、play()、drop() 删掉
// L = { run, step 现在这一题, stop(), back(), quiet() 打开「现在不方便」 }
//
// TeachLesson.T（测试、演示用；平常什么都不动）：
//   hear([...])   排好「识别」接下来听到什么，一次听一条：'字' | ['第一种听法', '第二种'] | '' 没出声 | { fail: 'mic' | 'unheard' | 'mute' | 'net' } | { loud: true } 只有声音
//                 还可以给一个函数 (要说的那句, 这一题) => 上面任何一种；排完了就当没出声
//   fast(true)    不等动画、不放声音（一节课几秒钟走完）      state() → { kind, step, view, waiting 在等什么 }
//   tap(什么)      点画面上的：'go' 主按钮 | 'mic' | 'left' | 'right' | 'opt:2' 第几个选项 | 'right!' 对的那个 | 'wrong!' 错的
//   log           [{ kind, res }] 这一次每一题交上去的回答
//
// 画面上的钩子（别的文件不要靠它，测试看）：容器上 data-step 题型、data-view 这一题走到哪儿。
(function (root) {
  'use strict';
  if (typeof window === 'undefined') return;
})(typeof window !== 'undefined' ? window : globalThis);
