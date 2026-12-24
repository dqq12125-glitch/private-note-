// 换人、家长那道关、手机和账号对不上的那几页（方案 §2.2、§2.3、§5.2，B 包来写）。现在是空壳：先占好名字，别的文件可以照着叫。
//
// EchoWhoUI.gate(kind, done)：要家长来的时候叫。过了关才叫 done({ how: 'pin' | 'gate' })，没过不叫。
//   kind：'raise' 改成 13 岁以上 / 'pin' 第一次设家长密码 / 'reset'、'restore' 清空、恢复 / 'account' 删掉账号重来……
// 空壳一律当没过：不叫 done、返回 false。没写好的时候宁可打不开，也不能放过去。
(function (root) {
  'use strict';
  const api = {
    shell: true,             // 还是空壳（tools/who/check.js 看这个；写好以后删掉）
    gate: () => false,       // 开了那一页返回 true
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.EchoWhoUI = api;
})(typeof window !== 'undefined' ? window : globalThis);
