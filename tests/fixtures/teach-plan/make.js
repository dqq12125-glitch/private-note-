// 测试用的课：样品的两节（en.json / es.json / ja.json / zh.json）照打好包的样子拼成单元（形状写在 teach/course.js 开头）。
// make('en', 13) → { data, mean }：一座岛 5 节。第一座岛的前两节是真的内容，别的是抄本：编号、概念、意思各是各的（写法一样），
// 抄本的句子里原来用到上一节回声的地方，换成随便哪个以前的——真的内容也是这样带着旧的走。
'use strict';
const SRC = {}; ['en', 'es', 'ja', 'zh'].forEach(l => { SRC[l] = require('./' + l + '.json'); });
const copy = x => JSON.parse(JSON.stringify(x));

function make(lang, units) {
  const S = SRC[lang], D = { v: 1, lang, items: {}, lines: {}, look: {}, talks: {}, hear: {}, own: copy(S.own), glue: copy(S.glue), units: [] }, mean = {};
  const home = {}; S.items.forEach(i => { home[i.id] = i.lesson; });
  const total = units * 5;
  let seed = 7; const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n; };
  for (let i = 0; i < total; i++) {
    const src = i % 2 + 1, pair = Math.floor(i / 2), z = Math.floor(i / 5), n = i % 5 + 1, les = z + '.' + n, first = pair === 0;
    const name = (id, p) => (p === 0 ? id : id + '~' + p);
    // 这个回声在这一节里叫什么：自己这一节的跟着抄本走；上一节的换成以前哪一对里的
    const map = {}, to = id => (home[id] === undefined ? id : map[id] || (map[id] = name(id, home[id] === src ? pair : first ? 0 : Math.max(0, pair - rnd(7)))));
    const fix = x => Object.assign(copy(x), { p: x.p.map(y => [y[0], to(y[1])].concat(y.slice(2))) });
    const lid = id => { const m = /^(\w+)\.0\.[12]\.(\w+)$/.exec(id); return m ? `${m[1]}.${les}.${m[2]}` : to(id); };   // 句子、看一眼、对话的编号
    const items = S.items.filter(x => x.lesson === src).map(x => {
      const it = Object.assign(fix(x), { id: to(x.id), lesson: les, c: first ? x.c : x.c + '~' + pair, g: first ? x.g : x.g + ' nr ' + pair });
      if (it.ex) it.ex = lid(it.ex);
      if (['en', 'es'].includes(lang) ? it.t.replace(/[^aeiouyáéíóú]+/gi, ' ').trim().split(' ').length < 2 && !/\{/.test(it.t) : it.t.length < 3) it.tiny = 1;
      D.items[it.id] = it; return it.id;
    });
    const lines = S.lines.filter(x => x.lesson === src).map(x => { const y = Object.assign(fix(x), { lesson: les, uses: x.uses.map(to) }), id = lid(x.id); if (!first) y.g += ' nr ' + pair; delete y.id; D.lines[id] = y; return id; });
    S.look.filter(x => x.lesson === src).forEach(x => { D.look[lid(x.id)] = Object.assign(copy(x), { lesson: les, ex: x.ex.map(lid), ask: lid(x.ask) }); });
    const node = nd => Object.assign(copy(nd), { you: lid(nd.you), take: nd.take.map(c => c), say: nd.say.map(fix), react: (nd.react || []).map(fix) });
    S.talks.filter(x => x.lesson === src).forEach(x => {
      const nodes = {}; Object.keys(x.nodes).forEach(k => { nodes[k] = node(x.nodes[k]); });
      const tid = `${lang}.${les}.talk`, uid = `${lang}.${les}.use`; D.talks[tid] = { lesson: les, kind: 'lesson', who: x.who, start: x.start, short: x.short, nodes };
      // 去用一下：四步，只用上半节的；最后岛民问一句还没教过的
      const a = items.slice(0, 3), keys = ['a', 'b', 'c', 'd'], un = {};
      keys.forEach((k, j) => { un[k] = { say: copy(nodes.a.say).map(s => Object.assign(s, { id: k + '1' })), want: 'greet', take: [], you: a[j % 3], show: [a[j % 3]], react: [], next: keys[j + 1] ? [keys[j + 1]] : [] }; });
      un.d.openq = { id: 'd5', t: '…?', p: [], seg: ['…?'], r: ['…?'], g: 'a question you cannot answer yet', who: 'hugo' };
      D.talks[uid] = { lesson: les, kind: 'use', who: 'echo', start: 'a', nodes: un };
    });
    if (n === 1) D.units.push({ z, lessons: [], big: `${lang}.${z}.big`, again: `${lang}.${z}.again` });
    const L = { id: les, items, lines, look: `${lang}.${les}.look`, talk: `${lang}.${les}.talk`, use: `${lang}.${les}.use`, hear: [], who: S.talks[src - 1].who };
    D.units[z].lessons.push(L);
    mean['title.' + les] = 'Lesson ' + les;
    if (n === 5) {                                  // 大聊天：每节两步，中间有一处两条路；隔天那 4 句
      const us = D.units[z].lessons.map(x => Object.values(D.talks[x.talk].nodes)), say = (nd, id) => copy(nd.say).slice(0, 1).map(s => Object.assign(s, { id }));
      const all = [].concat(...us.map(ns => ns.slice(0, 2))), keys = all.map((_, j) => String.fromCharCode(97 + j)), bn = {}, an = {};
      all.forEach((nd, j) => { bn[keys[j]] = Object.assign(copy(nd), { say: say(nd, keys[j] + '1'), react: [], next: j === 3 ? ['e', 'f'] : keys[j + 1] ? [keys[j + 1]] : [] }); });
      all.filter((_, j) => j % 2 === 0).slice(0, 4).forEach((nd, j, a) => { an[keys[j]] = Object.assign(copy(nd), { say: say(nd, keys[j] + '1'), react: [], next: a[j + 1] ? [keys[j + 1]] : [] }); });
      D.talks[D.units[z].big] = { lesson: les, kind: 'island', who: 'polly', start: 'a', nodes: bn };
      D.talks[D.units[z].again] = { lesson: les, kind: 'again', who: 'polly', start: 'a', nodes: an };
    }
  }
  ['greet', 'tell.name', 'ask.name', 'glad.meet', 'ask.back', 'ask.repeat'].forEach(c => { mean['want.' + c] = 'want ' + c; });
  return { data: D, mean: { en: mean } };
}
module.exports = { make, LANGS: ['en', 'es', 'ja', 'zh'] };
