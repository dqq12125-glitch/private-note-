// 回声岛 · 十种题长什么样、怎么答（window.TeachSteps）。合同 tools/teach/TEACH.md §5，画面 tools/teach/DESIGN.md。
// 只给 teach/lesson.js 用：TeachSteps[题型](x, 这一题) → Promise<交给 TeachPlan 的 done() 的那份回答>
//   题型：goal meet ear say swap build reply look pair letters talk end；另有 ask（问一句：名字、国家、男女的写法、有点吵吗）、quiet（现在不方便）
//   x 是 lesson.js 给的这一题的「手」：x.say 念、x.listen 听、x.wait 等、x.pick 等他点……这一题被收掉时它们都停在那儿不再往下走
(function (root) {
  'use strict';
  if (typeof window === 'undefined') return;
})(typeof window !== 'undefined' ? window : globalThis);
