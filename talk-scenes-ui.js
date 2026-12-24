// AI 生活情景的页面：列表、卡片、办成了哪几件（方案 §4.5、§5.4、§7.4，C2 包来写）。现在是空壳。情景本身在 talk-scenes.js。
//
// EchoScenes.card()：首页的卡片（一段 HTML）。没有情景可以出就给 null，首页改出今天的话题。
// 能不能看先问 EchoWho.can('scenes')，每一件再问 EchoWho.ok(它的 for)；服务器没开的（/v1/me 的 scenes 里没有）不出。
(function (root) {
  'use strict';
  // talk-scenes.js 要是也往 EchoScenes 上放东西，在它的后面接着加，不盖掉
  const api = Object.assign((typeof module === 'undefined' && root.EchoScenes) || {}, {
    shell: true,             // 还是空壳（写好以后删掉）
    card: () => null,
    open: () => false,
  });
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.EchoScenes = api;
})(typeof window !== 'undefined' ? window : globalThis);
