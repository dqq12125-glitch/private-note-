// 回声岛 · 意思（window.TeachMean / Node 模块）。规矩在 tools/teach/TEACH.md §12。不碰 DOM。
// 找法：学的人的语言 → 英语那一份 → 条目自己带的英语 g。一律退到英语，绝不退到中文。
(function (root, make) {
  const M = make(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  if (typeof window !== 'undefined') window.TeachMean = M;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';
  const LANGS = ['zh', 'en', 'es', 'pt', 'ja', 'zh-Hant', 'id'];
  const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k) && o[k] !== '' && o[k] != null;
  // 两个意思是不是一样：去掉括号里的、标点、大小写再比
  const key = s => String(s || '').normalize('NFKC').toLowerCase().replace(/\([^)]*\)|（[^）]*）/g, '').replace(/\{[A-Z]+\d?(?::[A-Za-z]+)?\}/g, '_').replace(/[^\p{L}\p{N}_]/gu, '');
  // 这一对能不能配：意思就是答案本身的不行（学中文看中文、学西语看西语、学日语看日语）。英语看英语可以：用更简单的解释
  const pair = (lang, mean) => LANGS.includes(mean) && !(lang === 'zh' && (mean === 'zh' || mean === 'zh-Hant')) && !(lang !== 'en' && lang === mean);

  // 中文里夹着字母写的名字、数字，前后空一格（「我叫 Ana。」「去找 Hugo 说」），和别的句子一样。每一处填名字的都用它
  const gap = s => String(s).replace(/(\p{sc=Han})([A-Za-z0-9])/gu, '$1 $2').replace(/([A-Za-z0-9])(\p{sc=Han})/gu, '$1 $2');

  // o.course = TeachCourse.get(语言)；o.lang = 意思用哪门语言；o.data = TEACH_MEAN（平常不用给，装好了就在 window 上，每次现取）
  function create(o) {
    const C = o.course, lang = o.lang || 'en';
    const table = m => ((o.data || root.TEACH_MEAN || {})[C.lang] || {})[m];
    const en = id => { const t = table('en'); if (has(t, id)) return t[id]; const e = C.get(id); return e && e.g ? e.g : null; };
    const of = id => { const t = table(lang); return has(t, id) ? t[id] : en(id); };
    const mine = id => lang === 'en' ? en(id) !== null : has(table(lang), id);
    // 给人看的：只有说自己名字的回声和岛民的话填进自己的名字，别的空格（「这是 {NAME}」等）一律「___」
    const show = (id, own) => {
      const s = of(id); if (s == null) return null;
      const e = C.get(id), self = !e || !e.c || e.c === 'tell.name';
      const out = s.replace(/\{([A-Z]+)(\d?)(?::[A-Za-z]+)?\}/g, (_, c) => (c === 'NAME' && self && own && own.name ? own.name : '___'));
      return /^zh/.test(lang) && out !== s ? gap(out) : out;
    };
    // 一块一块的意思：[{ t, r, id, g }]。英语配英语不出（解释不是一词对一词）；查不到的 g 是 null
    const words = id => {
      const e = typeof id === 'string' ? C.get(id) : id; if (!e || !e.p || !pair(C.lang, lang) || C.lang === lang) return [];
      return e.p.map(([t, w, r]) => ({ t, r, id: w, g: /^\{/.test(String(w)) ? '___' : show(w) }));
    };
    const same = (a, b) => { const x = key(of(a)), y = key(of(b)); return !!x && x === y; };
    return {
      lang, of, show, words, same, mine,
      // 有的语言这一步说的是另一件事（日语的「そうですね」），先找它自己的那一句
      want: c => of('want.' + c + '@' + C.lang) || of('want.' + c) || of('want.' + C.same(c)), title: id => of('title.' + id), can: id => of('can.' + id),
      missing: ids => ids.filter(id => of(id) == null), far: ids => ids.filter(id => !mine(id)),   // 一个意思都没有的 / 退到英语的
    };
  }
  return { create, pair, key, gap, LANGS };
});
