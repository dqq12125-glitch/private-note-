// 剧情的成年人版（方案 §6.2，E 包来写）：整段换掉的戏，和一句一句换掉、去掉的台词。现在是空壳：都照原来的演。
//
// EchoStoryWho.run(哪一段, C)：原来的戏开头加一行 if (EchoStoryWho.run('f2call', C)) return;。演了成年人那段返回 true，没有就 false（照原来的演）。
// EchoStoryWho.fix(pages)：说话以前统一过一遍，按原文认，换掉或者去掉；不用改就原样给回去。
// 只有成年人走这里：问 EchoWho.can('adultStory')，不问 kidMode()——青少年在那里和成年人是一样的，会走错。
// 两版记的标记、给的东西必须一样，不然后面的岛过不去。
(function (root) {
  'use strict';
  const api = {
    shell: true,             // 还是空壳（写好以后删掉）
    run: () => false,
    fix: pages => pages,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.EchoStoryWho = api;
})(typeof window !== 'undefined' ? window : globalThis);
