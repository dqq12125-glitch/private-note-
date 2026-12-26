// 第二课的开场、跟读和拼句都走 show。检查真的意思包，避免只测已经正确的换词练习。
'use strict';
const Course = require('../teach/course'), Mean = require('../teach/mean');
const bad = [];
let count = 0, combos = 0;
const ok = (pass, ...info) => { if (!pass) bad.push(info); };
function from(id) {
  const k = id.slice('country.'.length);
  if (['hong-kong', 'taiwan', 'singapore', 'portugal'].includes(k)) return 'de';
  if (k === 'usa') return 'dos';
  if (k === 'philippines') return 'das';
  return 'japan vietnam pakistan nepal canada mexico peru chile brazil uk wales egypt iran'.split(' ').includes(k) ? 'do' : 'da';
}
for (const lang of ['en', 'es', 'ja', 'zh']) {
  require('../teach/data/' + lang);
  const C = Course.get(lang), all = C.own('country'), ids = Object.keys(all).filter(k => all[k].no !== 'learner');
  const lines = [...C.order, ...Object.keys(C.data.lines)].filter(k => C.get(k).t.includes('{COUNTRY}'));
  for (const [id, talk] of Object.entries(C.data.talks)) for (const n of Object.values(talk.nodes)) {
    for (const s of [...n.say, ...(n.react || [])]) if (s.t.includes('{COUNTRY}')) lines.push(id + '.' + s.id);
  }
  // 成年人那一版换过的回话也有国名。
  for (const [id, talk] of Object.entries(globalThis.TEACH_DATA[lang].adult.who || {})) {
    for (const s of Object.values(talk.say || {})) if (s.t.includes('{COUNTRY}')) lines.push(id + '.' + s.id);
  }
  ok(ids.length >= 43 && ['tell.from', 'ask.isfrom'].every(c => lines.some(k => C.get(k).c === c)), lang, '缺题或选项');
  for (const ui of ['en', 'es', 'ja', 'zh', 'zh-Hant', 'id', 'pt']) {
    // 照 teach/app.js 的 meanLang，同语种不配时用英语。
    const m = Mean.pair(lang, ui) ? ui : 'en';
    require('../teach/data/mean-' + lang + '-' + m);
    const M = Mean.create({ course: C, lang: m });
    for (const id of lines) ok(M.show(id, { COUNTRY: '?' }).includes('___'), lang, ui, id, '未选国名不能乱填');
    for (const COUNTRY of ids) {
      combos++;
      const name = M.of(COUNTRY);
      for (const id of lines) {
        const s = M.show(id, { COUNTRY }), e = C.get(id);
        count++;
        ok(s && name && !/[{}_]/.test(s) && s.toLowerCase().includes(name.toLowerCase()), lang, ui, id, COUNTRY, s, name);
        if (m === 'pt' && (e.c === 'tell.from' || e.c === 'ask.isfrom' || e.lesson === '0.2' && e.role === 'talk')) {
          ok(s.includes(from(COUNTRY) + ' ' + name), lang, ui, id, COUNTRY, s);
        }
      }
    }
    if (lang === 'en' && ui === 'pt') {
      const br = { COUNTRY: 'country.brazil' };
      ok(M.show('en.im_from_x', br) === 'Eu sou do Brasil.' && M.show('en.are_from_x', br) === 'Você é do Brasil?', '7 巴葡');
    }
    if (lang === 'es' && ui === 'en') ok(M.show('es.soy_de_x', { COUNTRY: 'country.usa' }) === "I'm from the United States.", '8 英文');
    if (lang === 'en' && ui === 'zh') ok(M.show('en.im_from_x', { COUNTRY: 'country.china' }) === '我是中国人。', '8 中文');
  }
}
console.log(combos + ' 组，' + count + ' 句，' + bad.length + ' 处没过', bad.slice(0, 3), bad.filter(x => x.length === 1));
process.exitCode = bad.length ? 1 : 0;
