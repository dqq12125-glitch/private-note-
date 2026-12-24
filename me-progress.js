// 「我的进度」那一页（方案 §3.1、§5.3，A 包来写）：13 岁以上的人看的，代替家长的周报。现在是空壳。
//
// EchoProgress.open()：打开这一页。能不能看先问 EchoWho.can('myProgress')；孩子的入口还是原来的周报。
(function (root) {
  'use strict';
  const api = {
    shell: true,             // 还是空壳（写好以后删掉）
    open: () => false,       // 开了返回 true；false = 没有这一页，照旧开周报
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.EchoProgress = api;
})(typeof window !== 'undefined' ? window : globalThis);
